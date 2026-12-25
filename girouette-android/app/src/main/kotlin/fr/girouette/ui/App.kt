package fr.girouette.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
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
import fr.girouette.*
import kotlinx.coroutines.delay

class Entree(val id: Int, val route: String)
class Avis(val texte: String, val action: String? = null, val faire: () -> Unit = {})
/** Pile d'écrans. À la base, le choix du sujet, puis l'accueil de ce sujet. Le bouton Retour d'Android remonte d'un écran. */
class Nav(initial: List<Entree>) {
    val pile = mutableStateListOf<Entree>().also { it.addAll(initial) }
    private var suivant = initial.maxOf { it.id } + 1
    var avis by mutableStateOf<Avis?>(null)
    val ici get() = pile.last()
    fun aller(route: String) { pile += Entree(suivant++, route) }
    fun remplacer(route: String) { pile[pile.lastIndex] = Entree(suivant++, route) }
    fun retour() { if (pile.size > 1) pile.removeAt(pile.lastIndex) }
    /** Le sujet choisi à l'entrée ; null tant qu'on n'est pas entré. */
    val sujet get() = pile.firstOrNull { it.route.startsWith("sujet-") }?.route?.substringAfter('-')
    /** Revient à l'accueil du sujet, sans en sortir. */
    fun accueil() { val n = if (sujet == null) 1 else 2; while (pile.size > n) pile.removeAt(pile.lastIndex) }
    fun onglet(route: String) { accueil(); if (route != ici.route) aller(route) }

    companion object {
        const val ACCUEIL = "accueil"
        val Sauveur = listSaver<Nav, String>({ n -> n.pile.map { "${it.id}|${it.route}" } }, { l -> Nav(l.map { Entree(it.substringBefore('|').toInt(), it.substringAfter('|')) }) })
    }
}

/** `barreSombre` : vrai quand le haut de l'écran est sombre, pour l'encre de la barre d'état. */
@Composable
fun App(e: Etat, depart: List<String> = emptyList(), barreSombre: (Boolean) -> Unit = {}) = GirouetteTheme {
    val c = LocalCouleurs.current; val nav = rememberSaveable(saver = Nav.Sauveur) { Nav((listOf(Nav.ACCUEIL) + depart).mapIndexed(::Entree)) }
    val garde = rememberSaveableStateHolder(); val ici = nav.ici; val route = ici.route; val type = route.substringBefore('-'); val reste = route.substringAfter('-', ""); val tete = type == "sujet"; val sujet = nav.sujet
    // Clavier ouvert : la barre du bas s'efface pour laisser la place. Comparer les hauteurs reste juste sur les vieux Android.
    val dens = LocalDensity.current; val clavier = WindowInsets.ime.getBottom(dens) > WindowInsets.navigationBars.getBottom(dens)
    SideEffect { barreSombre(tete || c.nuit) }
    BackHandler(nav.pile.size > 1) { nav.retour() }
    Box(Modifier.fillMaxSize().background(c.fond)) {
        Column(Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Horizontal)).imePadding()) {
            Box(Modifier.weight(1f).fillMaxWidth().then(if (tete) Modifier else Modifier.statusBarsPadding()).then(if (type == "jeu" || sujet == null) Modifier.navigationBarsPadding() else Modifier)) {
                garde.SaveableStateProvider(ici.id) {
                    when (type) {
                        "sujet" -> AccueilSujet(e, sujet(reste), nav); "cours" -> Sommaire(e, reste, nav); "theme" -> EcranThematique(e, reste, nav)
                        "dossier" -> EcranDossier(e, reste, nav); "etudes" -> EcranEtudes(e, nav); "cas" -> EcranCas(e, reste, nav)
                        "revision" -> Revision(e, reste, nav); "calculs" -> SerieCalculs(e, reste.ifEmpty { null }, nav)
                        "portee" -> EcranPortee(e, reste.substringBefore('-'), reste.substringAfter('-'), nav); "jeu" -> EcranJeu(e, reste.substringBefore('-'), reste.substringAfter('-'), nav)
                        "fiches" -> EcranFiches(e, reste, nav); "fiche" -> EditerFiche(e, reste, nav); "transfert" -> Transfert(e, nav)
                        else -> Entrees(e, nav)
                    }
                }
            }
            if (sujet != null && type != "jeu" && !clavier) Menu(sujet, if (type.startsWith("fiche")) "fiches" else if (type in listOf("cours", "theme", "dossier", "etudes", "cas") || e.contenu.thematique(reste) != null) "cours" else "sujet", nav)
        }
        if (tete) Box(Modifier.fillMaxWidth().windowInsetsTopHeight(WindowInsets.statusBars).background(teinteDe(reste)))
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
private fun Menu(sujet: String, actif: String, nav: Nav) {
    val c = LocalCouleurs.current; val taille = Styles.bouton.fontSize / (LocalDensity.current.fontScale / 1.15f).coerceAtLeast(1f) // les trois noms tiennent toujours sur une ligne
    Column(Modifier.background(c.fond).navigationBarsPadding()) {
        Filet()
        Row(Modifier.fillMaxWidth()) {
            for ((type, nom) in listOfNotNull("sujet" to "Aujourd’hui", if (sujet(sujet).cours != null) "cours" to "Cours" else null, "fiches" to "Fiches")) {
                val a = type == actif
                Box(Modifier.weight(1f).height(56.dp).selectable(a, role = Role.Tab) { nav.onglet("$type-$sujet") }.drawBehind { if (a) drawLine(c.accent, Offset(0f, 0f), Offset(size.width, 0f), 3.dp.toPx()) }, Alignment.Center) { Texte(nom, Styles.bouton.copy(fontWeight = if (a) FontWeight.SemiBold else FontWeight.Medium, fontSize = taille), if (a) c.encre else c.doux) }
            }
        }
    }
}

// --- Entrée ---
/** L'ouverture de l'app : choisir ce qu'on travaille. Les bandes se partagent la hauteur de l'écran. */
@Composable
private fun Entrees(e: Etat, nav: Nav) = BoxWithConstraints(Modifier.fillMaxSize()) {
    val haut = maxHeight; val serie = e.serie()
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        Column(Modifier.heightIn(min = haut)) {
            Page { Espace(20.dp); Titre("Carnet", Styles.h1); Espace(4.dp); Doux(if (serie > 1) "$serie jours de suite" else "Que veux-tu travailler ?"); Espace(18.dp) }
            for (s in COURS) Box(Modifier.fillMaxWidth().height(((haut - 262.dp) / 3).coerceIn(150.dp, 260.dp)).clickable(role = Role.Button) { nav.aller("sujet-${s.id}") }, Alignment.BottomStart) {
                Scene(e, s.id); Page(Modifier.padding(bottom = 14.dp)) { Titre(s.nom, Styles.h1.copy(fontSize = 34.sp, lineHeight = 40.sp), couleur = CLAIR); Texte(e.resume(s.id), couleur = CLAIR_DOUX) }
            }
            Page {
                Espace(6.dp); val libre = sujet("libre"); Rang(libre.nom, e.resume("libre"), filet = false) { nav.aller("sujet-libre") }; Filet()
                Box(Modifier.clickable(role = Role.Button) { nav.aller("transfert") }.heightIn(min = 52.dp), Alignment.CenterStart) { Doux("Transférer mes progrès", Styles.moyen.copy(textDecoration = TextDecoration.Underline)) }
            }
        }
    }
}
private val CLAIR = Color(0xFFF2F6F3)
private val CLAIR_DOUX = Color(0xFFCAD6D1)
/** L'image d'un sujet, assombrie vers le bas pour porter son titre. */
@Composable
private fun Scene(e: Etat, id: String, entete: Boolean = false) {
    val fond = teinteDe(id); val voile = if (LocalDensity.current.fontScale > 1.25f) 0.45f else 0.76f // plus les caractères sont grands, plus le titre monte
    Box(Modifier.fillMaxSize().background(fond)) {
        when (id) { "vent" -> SceneVents(jour(), Modifier.fillMaxSize()); "epoques" -> SceneDates(e.contenu, Modifier.fillMaxSize()); "anglais" -> ScenePhrases(e.contenu, jour(), Modifier.fillMaxSize()) }
        Box(Modifier.fillMaxSize().background(Brush.verticalGradient(0.15f to fond.copy(alpha = 0f), voile to fond.copy(alpha = 0.93f))))
        if (entete) Box(Modifier.fillMaxWidth().height(110.dp).background(Brush.verticalGradient(0.35f to fond.copy(alpha = 0.92f), 1f to fond.copy(alpha = 0f))))
    }
}

// --- Accueil d'un sujet ---
@Composable
private fun AccueilSujet(e: Etat, s: Sujet, nav: Nav) {
    val plan = e.plan(s.id); val i = plan.indexOfFirst { !it.fait }; val x = plan.getOrNull(i) ?: plan.lastOrNull(); val h = LocalConfiguration.current.screenHeightDp; val a = e.acquis(s.id)
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        Box(Modifier.fillMaxWidth().height(if (s.cours == null) 210.dp else (h * 0.42f).coerceIn(260f, 410f).dp), Alignment.BottomStart) {
            Scene(e, s.id, entete = true)
            Page(Modifier.align(Alignment.TopStart).statusBarsPadding()) { Box(Modifier.clickable(role = Role.Button) { nav.retour() }.heightIn(min = 48.dp).padding(end = 16.dp), Alignment.CenterStart) { Texte("←  Sujets", Styles.bouton, CLAIR) } }
            Page(Modifier.padding(bottom = 22.dp)) { Titre(s.titre, Styles.h1.copy(fontSize = 46.sp, lineHeight = 52.sp), couleur = CLAIR); Espace(4.dp); Texte(e.resume(s.id), couleur = CLAIR_DOUX) }
        }
        Page {
            Espace(20.dp)
            if (x != null) {
                BoutonLarge("${if (e.debut(s.id)) "Commencer" else "Continuer"} : ${x.nom}") { nav.aller(x.route) }
                Espace(28.dp); Titre("Aujourd’hui"); Espace(4.dp)
                plan.forEachIndexed { k, t -> Rang(t.nom, t.texte, if (t.fait) "Fait" else "", true, k == i, k > 0) { nav.aller(t.route) } }
            } else { Texte("Ajoute ici ce que tu veux retenir, sur n’importe quel sujet. À partir de quatre fiches, elles entrent dans Rafale et Correspondances.", Styles.lecture); Espace(18.dp); BoutonLarge("Ajouter une fiche") { nav.aller("fiche-nouvelle-${s.id}") } }
            val jeux = e.programmeDe(s.id)
            if (jeux.isNotEmpty()) {
                Espace(28.dp); Titre("Tous les exercices"); Espace(4.dp)
                jeux.forEachIndexed { k, id ->
                    val g = EXERCICES.getValue(id); val r = e.depot.progres.records[cleRecord(id, s.id)] ?: 0; val fait = e.depot.fait(id, s.id)
                    Rang(g.nom, g.but, if (fait) "Fait" else if (r > 0) "Record $r" else "", fait, filet = k > 0) { nav.aller(if (g.sujet && s.cours != null) "portee-$id-${s.id}" else "jeu-$id-${s.id}") }
                }
            }
            if (a.total > 0) {
                Espace(28.dp); Titre("Progression"); Espace(10.dp)
                Doux(if (a.vues > 0) "${pluriel(a.acquises, "acquise")} sur ${a.total}, ${pluriel(a.vues, "vue")}" else "${a.total} questions et fiches"); Espace(8.dp); Barre(a.acquises.toFloat() / a.total, a.vues.toFloat() / a.total)
                Espace(12.dp); Doux("Une question ou une fiche est acquise après trois bonnes réponses, à des jours différents.", Styles.moyen)
            }
            Espace(32.dp)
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
            Partie(e, e.posablesDe(sujet), { f, ok -> e.depot.noter(f.id, ok); if (!ok) rates[f.id] = f }, { p, s -> part = p; compte = s }) { score, total, unite ->
                if (bilan == null) { if (total == 0) { nav.avis = Avis("Aucune réponse : l’exercice n’est pas compté."); nav.retour() } else bilan = Bilan(score, total, unite, e.depot.partie(id, score, sujet, e.coursDe(sujet)), rates.values.toList()) }
            }
        }
        Column(Modifier.fillMaxSize()) {
            Page { Row(Modifier.fillMaxWidth().heightIn(min = 52.dp), Arrangement.spacedBy(14.dp), Alignment.CenterVertically) { Box(Modifier.clickable(role = Role.Button) { nav.retour() }.heightIn(min = 48.dp), Alignment.CenterStart) { Doux("Quitter", Styles.moyen) }; Barre(part, modifier = Modifier.weight(1f)); Texte(compte, Styles.fort, modifier = Modifier.widthIn(min = 32.dp), align = androidx.compose.ui.text.style.TextAlign.End) } }
            Jouer(id, partie)
        }
    } else Defilant {
        val cours = e.coursDe(sujet); val reste = e.programmeDe(cours).any { !e.depot.fait(it, cours) }; val suivant = e.prochainExercice(cours) ?: id
        val nom = e.contenu.thematique(sujet)?.nom
        Espace(40.dp); Doux(listOfNotNull(g.nom, nom).joinToString(", ")); Espace(12.dp); Titre("${b.score} / ${b.total}", Styles.h1.copy(fontSize = 64.sp, lineHeight = 72.sp)); Doux(if (b.record && b.score > 0) "${b.unite}, meilleur résultat à ce jour" else b.unite)
        Espace(20.dp)
        if (e.contenu.thematique(sujet) != null) BoutonLarge("Retour à la thématique") { if (nav.pile.getOrNull(nav.pile.size - 2)?.route == "theme-$sujet") nav.retour() else nav.remplacer("theme-$sujet") }
        else BoutonLarge("${if (reste) "Suite" else "Continuer"} : ${EXERCICES.getValue(suivant).nom}") { nav.remplacer("jeu-$suivant-$cours") }
        Espace(10.dp); Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) { Bouton("Refaire", Modifier.weight(1f)) { part = 0f; compte = "0"; numero++; bilan = null }; Bouton("Accueil", Modifier.weight(1f)) { nav.accueil() } }
        if (b.rates.isNotEmpty()) { Espace(28.dp); Titre("À revoir"); Espace(8.dp); for (f in b.rates) { Filet(); Column(Modifier.padding(vertical = 13.dp)) { Texte(reponse(f), Styles.rang.copy(fontSize = 20.sp)); Doux(f.s); if (f.x.isNotEmpty()) Texte(f.x) } } }
        Espace(36.dp)
    }
}
