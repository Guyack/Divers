package fr.girouette.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.layout.windowInsetsTopHeight
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.listSaver
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import fr.girouette.*
import kotlinx.coroutines.delay

class Entree(val id: Int, val route: String)
class Avis(val texte: String, val action: String? = null, val faire: () -> Unit = {})
/** Pile d'écrans. Le bouton Retour d'Android remonte d'un écran, jusqu'à l'accueil. */
class Nav(initial: List<Entree>) {
    val pile = mutableStateListOf<Entree>().also { it.addAll(initial) }
    private var suivant = initial.maxOf { it.id } + 1
    var avis by mutableStateOf<Avis?>(null)
    val ici get() = pile.last()
    fun aller(route: String) { pile += Entree(suivant++, route) }
    fun remplacer(route: String) { pile[pile.lastIndex] = Entree(suivant++, route) }
    fun retour() { if (pile.size > 1) pile.removeAt(pile.lastIndex) }
    fun accueil() { while (pile.size > 1) pile.removeAt(pile.lastIndex) }
    fun onglet(route: String) { accueil(); if (route != ACCUEIL) aller(route) }

    companion object {
        const val ACCUEIL = "accueil"
        val Sauveur = listSaver<Nav, String>({ n -> n.pile.map { "${it.id}|${it.route}" } }, { l -> Nav(l.map { Entree(it.substringBefore('|').toInt(), it.substringAfter('|')) }) })
    }
}

/** `barreSombre` : vrai quand le haut de l'écran est sombre, pour l'encre de la barre d'état. */
@Composable
fun App(e: Etat, depart: String = Nav.ACCUEIL, barreSombre: (Boolean) -> Unit = {}) = GirouetteTheme {
    val c = LocalCouleurs.current; val nav = rememberSaveable(saver = Nav.Sauveur) { Nav(listOfNotNull(Entree(0, Nav.ACCUEIL), if (depart != Nav.ACCUEIL) Entree(1, depart) else null)) }
    val garde = rememberSaveableStateHolder(); val ici = nav.ici; val route = ici.route; val type = route.substringBefore('-'); val reste = route.substringAfter('-', ""); val accueil = route == Nav.ACCUEIL
    // Clavier ouvert : la barre du bas s'efface pour laisser la place. Comparer les hauteurs reste juste sur les vieux Android.
    val dens = LocalDensity.current; val clavier = WindowInsets.ime.getBottom(dens) > WindowInsets.navigationBars.getBottom(dens)
    SideEffect { barreSombre(accueil || c.nuit) }
    BackHandler(nav.pile.size > 1) { nav.retour() }
    Box(Modifier.fillMaxSize().background(c.fond)) {
        Column(Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Horizontal)).imePadding()) {
            Box(Modifier.weight(1f).fillMaxWidth().then(if (accueil) Modifier else Modifier.statusBarsPadding()).then(if (type == "jeu") Modifier.navigationBarsPadding() else Modifier)) {
                garde.SaveableStateProvider(ici.id) {
                    when (type) {
                        "cours" -> Sommaire(e, reste, nav); "dossier" -> EcranDossier(e, reste, nav); "cas" -> EcranCas(e, reste, nav)
                        "revision" -> Revision(e, nav); "calculs" -> SerieCalculs(e, nav)
                        "jeu" -> EcranJeu(e, reste.substringBefore('-'), reste.substringAfter('-'), nav)
                        "fiches" -> EcranFiches(e, nav); "fiche" -> EditerFiche(e, reste, nav); "transfert" -> Transfert(e, nav)
                        else -> Accueil(e, nav)
                    }
                }
            }
            if (type != "jeu" && !clavier) Menu(if (type in listOf("cours", "dossier", "cas")) "cours-vent" else if (type.startsWith("fiche")) "fiches" else Nav.ACCUEIL, nav)
        }
        if (accueil) Box(Modifier.fillMaxWidth().windowInsetsTopHeight(WindowInsets.statusBars).background(MER))
        nav.avis?.let { a ->
            LaunchedEffect(a) { delay(if (a.action != null) 7000 else 3000); if (nav.avis == a) nav.avis = null }
            Row(Modifier.align(Alignment.BottomCenter).navigationBarsPadding().imePadding().padding(start = 12.dp, end = 12.dp, bottom = 70.dp).widthIn(max = 560.dp).clip(RoundedCornerShape(3.dp)).background(if (c.nuit) Color(0xFF2D403C) else c.encre).padding(start = 16.dp, end = 6.dp).annonce(), verticalAlignment = Alignment.CenterVertically) {
                Texte(a.texte, couleur = Color.White, modifier = Modifier.weight(1f, false).padding(vertical = 12.dp))
                if (a.action != null) Box(Modifier.clickable(role = Role.Button) { nav.avis = null; a.faire() }.heightIn(min = 48.dp).padding(horizontal = 12.dp), Alignment.Center) { Texte(a.action, Styles.bouton.copy(textDecoration = TextDecoration.Underline), Color.White) } else Box(Modifier.padding(end = 10.dp))
            }
        }
    }
}

@Composable
private fun Menu(actif: String, nav: Nav) {
    val c = LocalCouleurs.current; val taille = Styles.bouton.fontSize / (LocalDensity.current.fontScale / 1.15f).coerceAtLeast(1f) // les trois noms tiennent toujours sur une ligne
    Column(Modifier.background(c.fond).navigationBarsPadding()) {
        Filet()
        Row(Modifier.fillMaxWidth()) {
            for ((route, nom) in listOf(Nav.ACCUEIL to "Aujourd’hui", "cours-vent" to "Cours", "fiches" to "Fiches")) {
                val a = route == actif
                Box(Modifier.weight(1f).height(56.dp).selectable(a, role = Role.Tab) { nav.onglet(route) }.drawBehind { if (a) drawLine(c.accent, Offset(0f, 0f), Offset(size.width, 0f), 3.dp.toPx()) }, Alignment.Center) { Texte(nom, Styles.bouton.copy(fontWeight = if (a) FontWeight.SemiBold else FontWeight.Medium, fontSize = taille), if (a) c.encre else c.doux) }
            }
        }
    }
}

// --- Aujourd'hui ---
@Composable
private fun Accueil(e: Etat, nav: Nav) {
    val plan = e.plan(); val i = plan.indexOfFirst { !it.fait }; val x = plan.getOrNull(i) ?: plan.last(); val h = LocalConfiguration.current.screenHeightDp; var sujet by remember { mutableStateOf<String?>(null) }; val faits = e.exercicesFaits()
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        Box(Modifier.fillMaxWidth().height((h * 0.44f).coerceIn(260f, 430f).dp).background(MER), Alignment.BottomStart) {
            SceneVents(jour(), Modifier.fillMaxSize())
            Box(Modifier.fillMaxSize().background(Brush.verticalGradient(0.35f to Color(0x00102F31), 0.85f to Color(0xE6102F31))))
            Page(Modifier.padding(bottom = 22.dp)) { Titre("Girouette", Styles.h1.copy(fontSize = 46.sp, lineHeight = 52.sp), couleur = Color(0xFFF2F6F3)); Espace(4.dp); Texte(e.resume(), couleur = Color(0xFFC4D5CE)) }
        }
        Page {
            Espace(20.dp); BoutonLarge("${if (e.debut) "Commencer" else "Continuer"} : ${x.nom}") { nav.aller(x.route) }
            Espace(28.dp); Titre("Aujourd’hui"); Espace(4.dp)
            plan.forEachIndexed { k, s -> Rang(s.nom, s.texte, if (s.fait) "Fait" else "", true, k == i, k > 0) { nav.aller(s.route) } }
            Espace(28.dp); Titre("Tous les exercices"); Espace(4.dp)
            programme(jour()).forEachIndexed { k, id ->
                val g = EXERCICES.getValue(id); val r = e.depot.progres.records[id] ?: 0
                Rang(g.nom, g.but, if (id in faits) "Fait" else if (r > 0) "Record $r" else "", id in faits, filet = k > 0) { if (g.sujet) sujet = id else nav.aller("jeu-$id-tout") }
            }
            Espace(28.dp); Titre("Progression"); Espace(6.dp)
            for (t in e.contenu.themes) {
                val a = e.acquis(t.id); if (a.total == 0) continue
                Column(Modifier.padding(vertical = 11.dp)) { Texte(t.nom, Styles.fort); Doux(if (a.vues > 0) "${pluriel(a.acquises, "acquise")} sur ${a.total}, ${pluriel(a.vues, "vue")}" else "${a.total} questions et fiches", Styles.moyen); Espace(8.dp); Barre(a.acquises.toFloat() / a.total, a.vues.toFloat() / a.total) }
            }
            Espace(10.dp); Doux("Une question ou une fiche est acquise après trois bonnes réponses, à des jours différents.", Styles.moyen)
            Box(Modifier.clickable(role = Role.Button) { nav.aller("transfert") }.heightIn(min = 48.dp), Alignment.CenterStart) { Doux("Transférer mes progrès", Styles.moyen.copy(textDecoration = TextDecoration.Underline)) }
            Espace(28.dp)
        }
    }
    sujet?.let { id ->
        val possibles = e.contenu.themes.filter { t -> e.posables.count { it.th == t.id } >= 4 }
        Dialog({ sujet = null }) {
            Column(Modifier.clip(RoundedCornerShape(4.dp)).background(LocalCouleurs.current.fond).verticalScroll(rememberScrollState()).padding(22.dp), Arrangement.spacedBy(8.dp)) {
                Titre(EXERCICES.getValue(id).nom); Espace(2.dp)
                for ((th, nom) in listOf("tout" to "Tous les sujets") + possibles.map { it.id to it.nom }) Bouton(nom, Modifier.fillMaxWidth(), centre = false) { sujet = null; nav.aller("jeu-$id-$th") }
                Bouton("Annuler", Modifier.fillMaxWidth(), discret = true, centre = false) { sujet = null }
            }
        }
    }
}

// --- Exercice et bilan ---
private class Bilan(val score: Int, val total: Int, val unite: String, val record: Boolean, val rates: List<Fiche>)
@Composable
private fun EcranJeu(e: Etat, id: String, sujet: String, nav: Nav) {
    var part by remember { mutableFloatStateOf(0f) }; var compte by remember { mutableStateOf("0") }; var bilan by remember { mutableStateOf<Bilan?>(null) }; var numero by remember { mutableIntStateOf(0) }; val g = EXERCICES.getValue(id)
    val b = bilan
    if (b == null) androidx.compose.runtime.key(numero) {
        val rates = remember { linkedMapOf<String, Fiche>() }
        val partie = remember {
            Partie(e, e.posables.filter { sujet == "tout" || it.th == sujet }, { f, ok -> e.depot.noter(f.id, ok); if (!ok) rates[f.id] = f }, { p, s -> part = p; compte = s }) { score, total, unite ->
                if (bilan == null) { if (total == 0) { nav.avis = Avis("Aucune réponse : l’exercice n’est pas compté."); nav.accueil() } else bilan = Bilan(score, total, unite, e.depot.partie(id, score), rates.values.toList()) }
            }
        }
        Column(Modifier.fillMaxSize()) {
            Page { Row(Modifier.fillMaxWidth().heightIn(min = 52.dp), Arrangement.spacedBy(14.dp), Alignment.CenterVertically) { Box(Modifier.clickable(role = Role.Button) { nav.accueil() }.heightIn(min = 48.dp), Alignment.CenterStart) { Doux("Quitter", Styles.moyen) }; Barre(part, modifier = Modifier.weight(1f)); Texte(compte, Styles.fort, modifier = Modifier.widthIn(min = 32.dp), align = androidx.compose.ui.text.style.TextAlign.End) } }
            Jouer(id, partie)
        }
    } else Defilant {
        val reste = programme(jour()).any { it !in e.exercicesFaits() }; val suivant = e.prochainExercice()
        Espace(40.dp); Doux(g.nom); Titre("${b.score} / ${b.total}", Styles.h1.copy(fontSize = 64.sp, lineHeight = 72.sp)); Doux(if (b.record && b.score > 0) "${b.unite}, meilleur résultat à ce jour" else b.unite)
        Espace(20.dp); BoutonLarge("${if (reste) "Suite" else "Continuer"} : ${EXERCICES.getValue(suivant).nom}") { nav.remplacer("jeu-$suivant-tout") }
        Espace(10.dp); Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) { Bouton("Refaire", Modifier.weight(1f)) { part = 0f; compte = "0"; numero++; bilan = null }; Bouton("Accueil", Modifier.weight(1f)) { nav.accueil() } }
        if (b.rates.isNotEmpty()) { Espace(28.dp); Titre("À revoir"); Espace(8.dp); for (f in b.rates) { Filet(); Column(Modifier.padding(vertical = 13.dp)) { Texte(reponse(f), Styles.rang.copy(fontSize = 20.sp)); Doux(f.s); if (f.x.isNotEmpty()) Texte(f.x) } } }
        Espace(36.dp)
    }
}
