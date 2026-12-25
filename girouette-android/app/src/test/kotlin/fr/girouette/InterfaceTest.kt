package fr.girouette

import android.graphics.Bitmap
import androidx.activity.ComponentActivity
import androidx.compose.runtime.getValue
import androidx.compose.runtime.setValue
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performTextInput
import fr.girouette.ui.App
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File

/** Parcourt l'app comme le ferait un doigt. Avec -Dvues=<dossier>, enregistre une image de chaque écran. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w400dp-h860dp-xhdpi")
abstract class Ecran {
    @get:Rule val r = createAndroidComposeRule<ComponentActivity>()
    protected val contenu = Contenu.lire(File("src/main/assets/contenu.json").readText())
    protected var texte: String? = null
    protected val e = Etat(contenu, Depot({ texte }) { texte = it })
    private val vues = System.getProperty("vues").orEmpty()

    /** Ouvre un écran comme si on y était arrivé par l'accueil de son sujet. */
    private fun chemin(route: String, sujet: String) = if (route == "accueil") emptyList() else if (route.startsWith("sujet-") || route == "transfert") listOf(route) else listOf("sujet-$sujet", route)
    protected fun ouvrir(route: String, sujet: String = "vent") { r.setContent { App(e, chemin(route, sujet)) }; r.waitForIdle() }
    /** Compare sans tenir compte des espaces insécables ni du balisage des indices, que l'affichage transforme. */
    private fun net(t: String) = t.replace(Regex("[\u00a0\u202f]"), " ").replace(Regex("[_^{}*\u2060]"), "")
    protected fun dit(t: String, partie: Boolean = false) = SemanticsMatcher("dit « $t »") { n -> n.config.getOrNull(SemanticsProperties.Text).orEmpty().any { if (partie) net(t) in net(it.text) else net(it.text) == net(t) } }
    protected fun tous(t: String, partie: Boolean = false) = r.onAllNodes(dit(t, partie))
    protected fun existe(t: String, partie: Boolean = false) = tous(t, partie).fetchSemanticsNodes().isNotEmpty()
    protected fun toucher(t: String) { tous(t).onFirst().let { n -> runCatching { n.performScrollTo() }; n.performClick() }; r.waitForIdle() }
    protected fun toucher(n: SemanticsNodeInteraction) { runCatching { n.performScrollTo() }; n.performClick(); r.waitForIdle() }
    protected fun attendre(t: String) = r.waitUntil(5000) { existe(t) }
    protected fun image(nom: String) {
        if (vues.isEmpty()) return
        if ("accueil" in nom) { Thread.sleep(900); r.waitForIdle() } // la scène du haut se calcule en arrière-plan
        r.runOnUiThread { val v = r.activity.window.decorView; val b = Bitmap.createBitmap(v.width, v.height, Bitmap.Config.ARGB_8888); v.draw(android.graphics.Canvas(b)); File(vues).mkdirs(); File(vues, "$nom.png").outputStream().use { b.compress(Bitmap.CompressFormat.PNG, 90, it) } }
    }
    /** Pousse chaque réglage à ses deux bouts. */
    protected fun reglages() {
        val m = SemanticsMatcher.keyIsDefined(SemanticsActions.SetProgress); val n = r.onAllNodes(m)
        for (i in n.fetchSemanticsNodes().indices) for (v in listOf(0f, 1000f)) { n[i].performSemanticsAction(SemanticsActions.SetProgress) { it(v) }; r.waitForIdle() }
    }
}

class CoursTest : Ecran() {
    private fun dossiers(cours: String) {
        var id = contenu.dossiersDe(cours).first().id; ouvrir("dossier-$id", cours)
        for (d in contenu.dossiersDe(cours)) {
            assertTrue(existe(d.but)); image("dossier-${d.id}"); reglages()
            for (q in contenu.questionsDe(d.id)) toucher(r.onAllNodes(dit(q.t) and SemanticsMatcher("actif") { SemanticsActions.OnClick in it.config && SemanticsProperties.Disabled !in it.config }).onFirst())
            assertTrue(d.id, e.fini(d.id)); id = d.id
            tous("Suite : ", true).fetchSemanticsNodes().firstOrNull()?.let { toucher(r.onNode(dit("Suite : ", true))) }
        }
        assertEquals(contenu.dossiersDe(cours).last().id, id)
    }
    @Test fun `dossiers du vent`() = dossiers("vent")
    @Test fun `dossiers des epoques et d'anglais`() { dossiers("epoques") }
    @Test fun `dossiers d'anglais`() = dossiers("anglais")

    @Test fun `etudes de cas`() {
        ouvrir("cas-${contenu.cas[0].id}")
        contenu.cas.forEachIndexed { i, c ->
            assertTrue(existe(c.but)); image("cas-${c.id}"); reglages()
            c.etapes.forEachIndexed { k, s -> toucher((if (i == 0) s.options.first { !it.juste } else s.options.first { it.juste }).texte); if (k < c.etapes.lastIndex) toucher("Étape suivante") }
            assertTrue(e.casFait(c.id)); assertEquals(if (i == 0) 0 else 1, e.depot.progres.mem.getValue("cas-${c.id}").n)
            image("cas-${c.id}-fin")
            if (i < contenu.cas.lastIndex) toucher("Cas suivant : ${contenu.cas[i + 1].titre}")
        }
    }
    @Test fun `trois calculs, une solution demandee puis d'autres valeurs`() {
        ouvrir("calculs"); image("calcul")
        repeat(3) { i ->
            if (i == 0) { toucher(r.onNode(hasSetTextAction())); r.onNode(hasSetTextAction()).performTextInput("abc"); toucher("Vérifier"); assertTrue(existe("Écris un nombre, par exemple 12,5.")) }
            toucher("Voir la solution"); image("calcul-$i"); toucher(if (i < 2) "Suivant" else "Terminer")
        }
        assertTrue(e.depot.fait("calculs", "vent")); assertEquals(3, e.calculsVus())
        toucher("Retour à aujourd’hui"); assertTrue(existe("Tous les exercices"))
    }
    private fun revision(sujet: String, ids: List<String>) {
        val hier = jour() - 1
        e.depot.importer("""{"progres":{"mem":{${ids.joinToString(",") { "\"$it\":{\"n\":1,\"du\":$hier,\"maj\":1}" }}},"jours":{},"records":{}},"fiches":[]}""")
        assertEquals(ids.toSet(), e.dues(sujet).toSet()); ouvrir("sujet-$sujet"); toucher("Continuer : Révision")
        repeat(ids.size) { i ->
            image("revision-$sujet-$i"); val f = ids.mapNotNull(e::fiche).firstOrNull { existe(it.s) }; val q = contenu.questions.firstOrNull { existe(it.s) }
            toucher(if (f != null) reponse(f) else q!!.t); toucher(if (i < ids.lastIndex) "Suivant" else "Terminer")
        }
        assertTrue(existe("${ids.size} bonnes réponses sur ${ids.size}.")); assertEquals(0, e.dues(sujet).size); assertTrue(e.depot.fait("revision", sujet))
    }
    private fun fiches(th: String, n: Int) = e.posables.filter { it.th == th && it.faux == null && it.force == null }.take(n).map { it.id }
    private fun questions(cours: String) = contenu.questionsDe(contenu.dossiersDe(cours)[0].id).take(2).map { it.id }
    @Test fun `revision du vent`() = revision("vent", questions("vent") + fiches("vent", 3))
    @Test fun `revision d'histoire`() = revision("epoques", questions("epoques") + e.posables.filter { it.an != null }.take(2).map { it.id })
    @Test fun `revision d'anglais`() = revision("anglais", questions("anglais") + fiches("anglais", 3))
}

class JeuxTest : Ecran() {
    private fun bilan(id: String, sujet: String) { attendre("Refaire"); image("$id-bilan"); assertTrue(e.depot.fait(id, sujet)); toucher("Refaire"); assertTrue(existe("Quitter")) }

    @Test fun `etat de la mer`() {
        ouvrir("jeu-souffle-vent", "vent"); image("souffle")
        repeat(6) { i -> if (i == 0) toucher("Lire la description officielle"); toucher("Valider"); image("souffle-$i"); toucher(if (i < 5) "Suivant" else "Voir le bilan") }
        bilan("souffle", "vent")
    }
    @Test fun `isobares`() {
        ouvrir("jeu-isobares-vent", "vent")
        repeat(6) { i ->
            image("isobares-$i")
            val cible = r.onAllNodes(SemanticsMatcher("cible") { n -> val d = n.config.getOrNull(SemanticsProperties.ContentDescription)?.firstOrNull().orEmpty(); d.startsWith("Point ") || d.startsWith("Flèche ") }).fetchSemanticsNodes()
            if (cible.isNotEmpty()) toucher(r.onNode(SemanticsMatcher("cible") { it.id == cible[0].id })) else toucher(tous("nœuds", true).onFirst())
            image("isobares-$i-rep"); toucher(if (i < 5) "Suivant" else "Voir le bilan")
        }
        bilan("isobares", "vent")
    }
    @Test fun `mot juste`() {
        var dit = ""; e.voix = { dit = it }; ouvrir("jeu-mot-anglais", "anglais"); image("mot")
        repeat(6) { i ->
            val f = e.posables.filter(::composable).first { f -> existe(f.s) && tous(mot(f).avant.trim().take(12), true).fetchSemanticsNodes().isNotEmpty() }
            r.onNode(hasSetTextAction()).performTextInput(if (i == 0) "zzz" else mot(f).mot); toucher("Vérifier")
            if (i == 0) { assertTrue(existe("Non. Encore un essai.")); toucher("Révéler une lettre"); toucher("Vérifier") }
            toucher("Écouter la phrase"); assertTrue(mot(f).mot in dit); image("mot-$i"); toucher(if (i < 5) "Suivant" else "Voir le bilan")
        }
        assertTrue(existe("5 / 6")); bilan("mot", "anglais")
    }
    @Test fun `chronologie`() {
        ouvrir("jeu-frise-epoques", "epoques"); image("frise"); repeat(7) { i -> toucher(if (i % 2 == 0) "Avant" else "Après"); image("frise-$i") }
        toucher("Voir le bilan"); bilan("frise", "epoques")
    }
    @Test fun `correspondances`() {
        ouvrir("jeu-paires-anglais", "anglais"); image("paires")
        repeat(2) { m ->
            val l = e.posables.filter { existe(reponse(it)) && existe(it.s) }.filter { f -> tous(reponse(f)).fetchSemanticsNodes().isNotEmpty() }
            for (f in l) if (!existe("Suivant") && !existe("Voir le bilan")) { toucher(reponse(f)); toucher(f.s) }
            image("paires-$m"); toucher(if (m == 0) "Suivant" else "Voir le bilan")
        }
        bilan("paires", "anglais")
    }
    @Test fun `rafale`() {
        r.mainClock.autoAdvance = false; r.setContent { App(e, listOf("sujet-vent", "jeu-rafale-vent")) }; r.mainClock.advanceTimeBy(300)
        fun repondre() { val f = e.posables.first { existe(it.s) && it.th == "vent" }; tous(reponse(f)).onFirst().performClick(); r.mainClock.advanceTimeBy(600) }
        repondre(); image("rafale"); repondre()
        r.mainClock.advanceTimeBy(130_000); r.mainClock.autoAdvance = true; r.waitForIdle(); assertTrue(existe("2 / 2")); image("rafale-bilan")
    }
}

class AccueilTest : Ecran() {
    private fun retour() { r.activityRule.scenario.onActivity { it.onBackPressedDispatcher.onBackPressed() }; r.waitForIdle() }
    @Test fun `choisir un sujet, y travailler, en changer`() {
        ouvrir("accueil"); image("accueil"); assertTrue(existe("Carnet") && existe("Vent") && existe("Histoire") && existe("Anglais") && existe("Mes sujets") && !existe("Cours"))
        toucher("Vent"); image("accueil-vent"); assertTrue(existe("Girouette") && existe("État de la mer") && !existe("Chronologie") && !existe("Mot juste")); toucher("Progression"); image("accueil-vent-bas")
        toucher("Cours"); image("cours-vent"); retour(); assertTrue(existe("Girouette")); toucher("←  Sujets"); assertTrue(existe("Carnet"))
        toucher("Histoire"); image("accueil-epoques"); assertTrue(existe("Chronologie") && !existe("Isobares")); toucher("Correspondances"); image("portee"); toucher("Antiquité"); assertTrue(existe("Quitter")); toucher("Quitter"); toucher("←  Retour")
        toucher("Cours"); image("cours-epoques"); toucher("Aujourd’hui"); retour(); toucher("Anglais"); image("accueil-anglais"); toucher("Cours"); image("cours-anglais"); toucher("Fiches"); image("fiches")
        assertTrue(existe("Faux amis et calques") && !existe("Antiquité")); retour(); retour(); assertTrue(existe("Carnet"))
    }
    @Test fun `mes sujets, vide puis rempli`() {
        ouvrir("sujet-libre"); image("libre-vide"); assertTrue(!existe("Cours")); toucher("Ajouter une fiche"); toucher("Plusieurs d’un coup"); r.onNode(hasSetTextAction()).performTextInput("a = un\nb = deux\nc = trois\nd = quatre"); toucher("Enregistrer")
        assertTrue(existe("Rafale")); image("libre"); toucher("Correspondances"); assertTrue(existe("Quitter")); toucher("Quitter"); toucher("Fiches"); image("libre-fiches"); assertTrue(existe("a"))
    }
    @Test fun `chercher et ajouter des fiches`() {
        ouvrir("fiches-vent"); r.onNode(hasSetTextAction()).performTextInput("cisaillement"); r.waitForIdle(); image("fiches-recherche")
        toucher("Ajouter"); image("fiche-nouvelle"); toucher("Aucune en particulier"); toucher("Le signal lidar"); toucher("Plusieurs d’un coup"); r.onNode(hasSetTextAction()).performTextInput("Lobe = Forme du faisceau\nGain = Rapport d’amplification"); image("fiche-lot"); toucher("Enregistrer")
        assertEquals(2, e.depot.fiches.size); assertTrue(e.depot.fiches.all { it.tq == "signal" }); image("fiches-avis")
    }
    @Test fun `modifier, supprimer, annuler`() {
        e.depot.mettre(Fiche("", "epoques", "", "Chute d'essai", an = 1492)); ouvrir("fiches-epoques", "epoques"); toucher("Chute d'essai"); toucher("Modifier")
        r.onAllNodes(hasSetTextAction())[3].performTextInput("Une note"); toucher("Enregistrer"); assertEquals("Une note", e.depot.fiches[0].x)
        toucher("Supprimer"); assertEquals(0, e.depot.fiches.size); toucher("Annuler"); assertEquals(1, e.depot.fiches.size)
    }
    @Test fun `transfert des progres`() {
        e.depot.noter("v-coriolis", true); ouvrir("transfert"); image("transfert"); toucher("Copier mes progrès"); toucher("Coller et ajouter")
        assertTrue(existe("Progrès ajoutés.")); assertEquals(1, e.depot.progres.mem.size)
    }
}

class ThematiqueTest : Ecran() {
    /** Chaque thématique s'ouvre depuis la précédente. */
    @Test fun `toutes les thematiques`() {
        for ((i, c) in COURS.withIndex()) {
            val l = contenu.thematiquesDe(c.id); if (i == 0) ouvrir("accueil") else { toucher("Aujourd’hui"); toucher("←  Sujets") }; toucher(c.nom); toucher("Cours")
            toucher(l[0].nom)
            l.forEachIndexed { k, t -> assertTrue(t.nom, existe(t.but)); image("theme-${t.id}"); if (k < l.lastIndex) toucher("Thématique suivante : ${l[k + 1].nom}") }
        }
    }
    @Test fun `parcours d'une thematique`() {
        ouvrir("cours-epoques", "epoques"); toucher(contenu.thematique("vingtieme")!!.nom); toucher("Chronologie")
        repeat(7) { toucher("Après") }; toucher("Voir le bilan"); attendre("Retour à la thématique"); image("theme-bilan"); toucher("Retour à la thématique"); assertTrue(existe(contenu.thematique("vingtieme")!!.but))
        assertTrue(e.depot.progres.mem.keys.all { e.fiche(it)!!.tq == "vingtieme" })
        toucher("Fiches"); r.waitForIdle()
    }
    @Test fun `revision, calculs et fiches d'une thematique`() {
        val hier = jour() - 1; e.depot.importer("""{"progres":{"mem":{"v-m-cnr":{"n":1,"du":$hier,"maj":1},"n-pax":{"n":1,"du":$hier,"maj":1}}},"fiches":[]}""")
        ouvrir("theme-signal"); toucher("Réviser : 1 question"); image("theme-revision"); assertTrue(existe("1 sur 1")); toucher("CNR"); toucher("Terminer"); toucher("Retour à la thématique")
        assertTrue(existe("Lire : ${contenu.dossiersDuTheme("signal")[0].titre}")); toucher("Série de calculs"); assertTrue(existe("1 sur 3")); toucher("←  Retour")
        toucher(r.onNode(dit("Termes, dates et explications de la thématique"))); image("theme-fiches"); assertTrue(existe("CNR") && !existe("Pax Romana"))
    }
}

/** Seulement avec -Dvues=<dossier> : chaque dossier et chaque cas en entier, sur un écran assez haut pour tout montrer. */
class PlanchesTest : Ecran() {
    private fun planches(l: List<String>) { org.junit.Assume.assumeTrue(System.getProperty("vues") != null); var i by androidx.compose.runtime.mutableStateOf(0); r.setContent { androidx.compose.runtime.key(i) { App(e, listOf("sujet-vent", l[i])) } }; for (n in l.indices) { i = n; r.waitForIdle(); image("long-" + l[n]) } }
    @Test @Config(sdk = [35], qualifiers = "w400dp-h6500dp-hdpi") fun `dossiers`() = planches(contenu.dossiers.map { "dossier-${it.id}" })
    @Test @Config(sdk = [35], qualifiers = "w400dp-h2200dp-hdpi") fun `cas`() = planches(contenu.cas.map { "cas-${it.id}" })
}

/** Même parcours en nuit, en petit écran et avec de grands caractères : rien ne doit planter ni disparaître. */
class SombreTest : Ecran() {
    @Test @Config(sdk = [35], qualifiers = "w400dp-h860dp-night-xhdpi") fun `nuit`() {
        ouvrir("accueil"); image("nuit-accueil"); toucher("Vent"); image("nuit-accueil-vent"); toucher("Cours"); image("nuit-cours")
    }
    @Test @Config(sdk = [35], qualifiers = "w400dp-h2600dp-night-xhdpi") fun `nuit, dossier`() { ouvrir("dossier-${contenu.dossiersDe("vent")[1].id}"); image("nuit-dossier"); toucher(contenu.questionsDe(contenu.dossiersDe("vent")[1].id)[0].t); image("nuit-question") }
    @Test @Config(sdk = [26], qualifiers = "w320dp-h568dp-xhdpi") fun `petit ecran, grands caracteres`() {
        RuntimeEnvironment.setFontScale(1.5f); ouvrir("accueil"); image("petit-accueil"); toucher("Vent"); image("petit-accueil-vent"); toucher("Cours"); toucher("Fiches"); toucher("Aujourd’hui"); toucher("État de la mer"); toucher("Valider"); toucher("Suivant")
    }
}
