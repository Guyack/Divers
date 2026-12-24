package fr.girouette.ui

import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.relocation.BringIntoViewRequester
import androidx.compose.foundation.relocation.bringIntoViewRequester
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.listSaver
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.toMutableStateList
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import fr.girouette.CALCULS
import fr.girouette.COURS
import fr.girouette.Etat
import fr.girouette.Option
import fr.girouette.Question
import fr.girouette.Tirage
import fr.girouette.annee
import fr.girouette.corriger
import fr.girouette.hasard
import fr.girouette.lireNombre
import fr.girouette.melanger
import fr.girouette.nb
import fr.girouette.question
import kotlinx.coroutines.delay
import kotlin.random.Random

fun nouvelleGraine() = Random.nextLong(1_000_000, 2_000_000_000)

/** Fait défiler la page pour montrer ce bloc, une fois. */
@OptIn(ExperimentalFoundationApi::class)
@Composable
fun Montrer(actif: Boolean, contenu: @Composable () -> Unit) {
    val r = remember { BringIntoViewRequester() }
    if (actif) LaunchedEffect(Unit) { delay(60); r.bringIntoView() }
    Box(Modifier.bringIntoViewRequester(r)) { contenu() }
}

@Composable
fun Defilant(etat: ScrollState = rememberScrollState(), modifier: Modifier = Modifier, contenu: @Composable ColumnScope.() -> Unit) = Page(modifier.fillMaxSize().verticalScroll(etat), contenu)

/** Une question à choix. L'ordre des propositions reste le même tant que l'écran existe. */
@Composable
fun Interroger(enonce: String, options: List<Option>, rang: Int = 0, ordonne: Boolean = false, suite: (Boolean) -> Unit) {
    val graine = rememberSaveable { nouvelleGraine() }; val l = remember(options) { if (ordonne) options else melanger(options, hasard(graine)) }
    var choisi by rememberSaveable { mutableIntStateOf(-1) }; var aLInstant by remember { mutableStateOf(false) }
    Column(Modifier.fillMaxWidth().padding(vertical = 18.dp)) {
        Titre(if (rang > 0) "$rang. $enonce" else enonce, Styles.h3); Espace(12.dp)
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            l.forEachIndexed { i, o ->
                val teinte = if (choisi < 0) null else if (o.juste) BON else if (i == choisi) MAUVAIS else null
                Bouton(o.texte, Modifier.fillMaxWidth(), actif = choisi < 0, centre = false, fond = teinte, encre = teinte?.let { androidx.compose.ui.graphics.Color.White }) { choisi = i; aLInstant = true; suite(o.juste) }
            }
        }
        if (choisi >= 0) Montrer(aLInstant) {
            val o = l[choisi]; val juste = l.first { it.juste }
            Column(Modifier.padding(top = 14.dp)) { Correction(o.juste, if (o.juste) "Exact" else "Non") { Texte(o.note, Styles.lecture); if (!o.juste && o.note != juste.note) { Espace(6.dp); Texte(juste.note, Styles.lecture) } } }
        }
    }
}
@Composable
fun Controle(e: Etat, q: Question, rang: Int = 0, suite: (Boolean) -> Unit = {}) =
    Interroger(q.s, remember(q) { listOf(Option(q.t, true, q.x)) + q.faux.map { Option(it, false, q.x) } }, rang) { ok -> e.depot.noter(q.id, ok); suite(ok) }

/** Une application numérique : énoncé tiré au hasard, réponse au clavier, erreurs fréquentes reconnues. */
@Composable
fun Calcul(e: Etat, id: String, suite: (Boolean) -> Unit = {}) {
    var graine by rememberSaveable { mutableLongStateOf(nouvelleGraine()) }; var saisie by rememberSaveable(graine) { mutableStateOf("") }; var essais by rememberSaveable(graine) { mutableIntStateOf(0) }
    var fini by rememberSaveable(graine) { mutableIntStateOf(0) } // 1 : exact, 2 : solution donnée
    var message by rememberSaveable(graine) { mutableStateOf("") }; var aLInstant by remember(graine) { mutableStateOf(false) }
    val m = CALCULS.getValue(id); val c = remember(graine) { m.faire(Tirage(hasard(graine))) }; val focus = LocalFocusManager.current; val couleurs = LocalCouleurs.current
    fun conclure(ok: Boolean) { fini = if (ok) 1 else 2; message = ""; aLInstant = true; focus.clearFocus(); e.depot.noter("calc-$id", ok && essais == 0); suite(ok) }
    fun verifier() {
        val v = lireNombre(saisie); if (v == null) { message = "Écris un nombre, par exemple 12,5."; return }
        val r = corriger(c, v); if (r.ok) return conclure(true)
        if (++essais > 2) return conclure(false)
        message = r.message ?: if (essais > 1) "Toujours pas. Encore un essai avant la solution." else "Non. Vérifie les unités et la formule."
    }
    Column(Modifier.fillMaxWidth().padding(vertical = 18.dp), Arrangement.spacedBy(12.dp)) {
        Titre(m.nom, Styles.h3); Texte(c.q, Styles.lecture)
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Texte(if (c.unite.isEmpty()) "Réponse, sans unité" else "Réponse en ${c.unite}", Styles.moyen.copy(fontWeight = FontWeight.Medium))
            Champ(saisie, { saisie = it }, style = Styles.corps.copy(fontSize = Styles.rang.fontSize), actif = fini == 0, clavier = KeyboardOptions(keyboardType = KeyboardType.Text, imeAction = ImeAction.Done), valider = ::verifier)
        }
        if (message.isNotEmpty()) Texte(message, Styles.corps.copy(fontWeight = FontWeight.Medium), couleurs.accent, Modifier.annonce())
        if (fini == 0) Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) { Bouton("Voir la solution", Modifier.weight(1f)) { conclure(false) }; Bouton("Vérifier", Modifier.weight(1f), principal = true, clic = ::verifier) }
        else Montrer(aLInstant) {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Correction(fini == 1, if (fini == 1) "Exact" else "Réponse : ${nb(c.rep, c.d)} ${c.unite}") { Texte(c.solution, Styles.lecture) }
                BoutonLarge("Autres valeurs", principal = false) { graine = nouvelleGraine() }
            }
        }
    }
}

@Composable
fun Sommaire(e: Etat, cours: String, nav: Nav) = Defilant {
    val l = e.contenu.dossiersDe(cours); val p = e.prochainDossier(cours)
    Espace(8.dp); Puces(COURS.map { it.first to it.second }, cours) { nav.remplacer("cours-$it") }
    Espace(18.dp); Titre(COURS.first { it.first == cours }.third, Styles.h1); Espace(8.dp); Doux(e.avance(cours))
    if (p != null) { Espace(18.dp); BoutonLarge("${if (p == l.first() && e.vues(p.id) == 0) "Commencer" else "Continuer"} : ${p.titre}") { nav.aller("dossier-${p.id}") } }
    for (n in e.contenu.niveaux.filter { it.cours == cours }) {
        Espace(34.dp); Titre(n.nom); Espace(4.dp); Doux(n.but); Espace(6.dp)
        l.filter { it.niveau == n.id }.forEachIndexed { i, d -> Rang(d.titre, d.but, e.etat(d), e.fini(d.id), filet = i > 0) { nav.aller("dossier-${d.id}") } }
    }
    if (cours == "vent") {
        val n = e.calculsVus()
        Espace(34.dp); Titre("Applications numériques"); Rang("Série de calculs", "Trois énoncés, avec des valeurs nouvelles à chaque fois", if (n > 0) "$n sur ${CALCULS.size}" else "", filet = false) { nav.aller("calculs") }
        Espace(34.dp); Titre("Études de cas"); Espace(4.dp); Doux("Des données simulées, une situation, des décisions à justifier."); Espace(6.dp)
        e.contenu.cas.forEachIndexed { i, k -> Rang(k.titre, k.but, if (e.casFait(k.id)) "Fait" else "", true, filet = i > 0) { nav.aller("cas-${k.id}") } }
    }
    Espace(20.dp)
    Doux(if (cours == "vent") "Les articles cités n’ont été consultés que par leurs résumés et extraits, et les ouvrages sont cités de mémoire : vérifie dans le texte d’origine avant un usage professionnel." else "Les ouvrages sont cités de mémoire. Chaque dossier résume des débats : il ne remplace pas leur lecture.", Styles.moyen)
    Espace(36.dp)
}

/** Une formule ne se coupe qu'avant un signe, jamais dans un produit. */
private fun formule(t: String) = t.replace(Regex(" (?=sin|cos|ln|√)|(?<=sin|cos|ln) "), "\u00a0")

@Composable
fun EcranDossier(e: Etat, id: String, nav: Nav) = Defilant {
    val d = e.contenu.dossier(id); val c = e.contenu.coursDe(d); val l = e.contenu.dossiersDe(c); val apres = l.getOrNull(l.indexOf(d) + 1); val couleurs = LocalCouleurs.current; val uri = LocalUriHandler.current
    Retour { nav.retour() }
    Titre(d.titre, Styles.h1); Espace(8.dp); Doux(d.but); Espace(20.dp)
    d.corps.forEachIndexed { i, b ->
        when (b.t) {
            "h" -> { Espace(if (i == 0) 0.dp else 20.dp); Titre(b.texte); Espace(10.dp) }
            "p" -> { Texte(b.texte, Styles.lecture); Espace(18.dp) }
            "l" -> { Points(b.lignes.map { it[0] }); Espace(18.dp) }
            "eq" -> { Filet(); Column(Modifier.padding(vertical = 16.dp)) { Texte(formule(b.texte), Styles.formule); if (b.legende.isNotEmpty()) { Espace(4.dp); Doux(b.legende, Styles.moyen) } }; Filet(); Espace(18.dp) }
            "fig" -> { Espace(8.dp); Figure(b.nom, b.legende, b, e.contenu.fiches); Espace(26.dp) }
            "tab" -> { Tableau(b.tetes, b.lignes); Espace(20.dp) }
        }
    }
    Espace(18.dp); Filet(couleurs.encre, 2.dp); Espace(16.dp); Titre("À retenir"); Espace(10.dp); Points(d.retenir)
    val calculs = CALCULS.filterValues { it.cours == id }.keys
    if (calculs.isNotEmpty()) { Espace(38.dp); Titre(if (calculs.size > 1) "Applications numériques" else "Application numérique"); calculs.forEachIndexed { i, k -> if (i > 0) Filet(); key(k) { Calcul(e, k) } } }
    Espace(30.dp); Titre("Questions de contrôle")
    e.contenu.questionsDe(id).forEachIndexed { i, q -> if (i > 0) Filet(); key(q.id) { Controle(e, q, i + 1) { if (e.fini(id)) e.depot.marquer("lecture") } } }
    val cas = e.contenu.cas.filter { id in it.dossiers }
    if (cas.isNotEmpty()) { Espace(24.dp); Titre("Mettre en pratique"); cas.forEachIndexed { i, k -> Rang(k.titre, k.but, filet = i > 0) { nav.aller("cas-${k.id}") } } }
    Espace(28.dp); Titre("Sources"); Espace(10.dp)
    Points(d.sources.map { it.texte }) { i ->
        val s = d.sources[i]
        if (s.url == null) Texte(s.texte, Styles.moyen)
        else Texte(s.texte, Styles.moyen.copy(textDecoration = TextDecoration.Underline), modifier = Modifier.clickable(role = Role.Button) { runCatching { uri.openUri(s.url) } }.heightIn(min = 32.dp))
    }
    Espace(24.dp)
    if (apres != null) BoutonLarge("Suite : ${apres.titre}") { nav.remplacer("dossier-${apres.id}") } else BoutonLarge("Retour au cours") { nav.retour() }
    Espace(40.dp)
}

@Composable
fun EcranCas(e: Etat, id: String, nav: Nav) = Defilant {
    val c = e.contenu.cas.first { it.id == id }; val couleurs = LocalCouleurs.current
    val reponses = rememberSaveable(saver = listSaver({ it.toList() }, { it.toMutableStateList() })) { mutableStateListOf<Boolean>() }; var etape by rememberSaveable { mutableIntStateOf(0) }
    Retour { nav.retour() }
    Titre(c.titre, Styles.h1); Espace(8.dp); Doux(c.but); Espace(20.dp); Texte(c.contexte, Styles.lecture); Espace(26.dp)
    Figure(c.fig, "Données simulées pour l’exercice."); Espace(20.dp)
    for (i in 0..etape) key(i) {
        Filet()
        Montrer(i > 0 && reponses.size == i) {
            Interroger(c.etapes[i].q, c.etapes[i].options, i + 1) { ok ->
                reponses += ok
                if (reponses.size == c.etapes.size) { e.depot.noter("cas-$id", reponses.all { it }); e.depot.marquer("lecture") }
            }
        }
    }
    if (reponses.size == etape + 1 && etape < c.etapes.lastIndex) BoutonLarge("Étape suivante") { etape++ }
    if (reponses.size == c.etapes.size) {
        val autre = remember { e.contenu.cas.firstOrNull { !e.casFait(it.id) } }
        Espace(14.dp); Filet(couleurs.encre, 2.dp); Espace(16.dp); Titre("Bilan"); Espace(10.dp); Texte("${reponses.count { it }} sur ${c.etapes.size}. ${c.bilan}", Styles.lecture); Espace(10.dp)
        c.dossiers.map(e.contenu::dossier).forEach { d -> Rang(d.titre, d.but, e.etat(d), e.fini(d.id)) { nav.aller("dossier-${d.id}") } }
        Espace(18.dp)
        if (autre != null) BoutonLarge("Cas suivant : ${autre.titre}") { nav.remplacer("cas-${autre.id}") } else BoutonLarge("Retour au cours") { nav.retour() }
    }
    Espace(40.dp)
}

/** Des exercices l'un après l'autre ; le bouton « Suivant » reste sous le pouce. */
@Composable
private fun <T> Suite(titre: String, l: List<T>, vide: String, nav: Nav, fini: () -> Unit, faire: @Composable ColumnScope.(T, (Boolean) -> Unit) -> Unit) {
    var i by rememberSaveable { mutableIntStateOf(0) }; var bons by rememberSaveable { mutableIntStateOf(0) }; var repondu by rememberSaveable { mutableStateOf(false) }
    Column(Modifier.fillMaxSize()) {
        key(i) {
            Defilant(modifier = Modifier.weight(1f)) {
                Retour { nav.retour() }
                Titre(titre, Styles.h1); Espace(16.dp)
                if (i >= l.size) { Texte(if (l.isEmpty()) vide else "$bons ${if (bons > 1) "bonnes réponses" else "bonne réponse"} sur ${l.size}.", Styles.lecture); Espace(20.dp); BoutonLarge("Retour à aujourd’hui") { nav.accueil() } }
                else { Doux("${i + 1} sur ${l.size}"); faire(l[i]) { ok -> if (!repondu) { repondu = true; if (ok) bons++ } }; Espace(20.dp) }
            }
        }
        if (repondu) Page(Modifier.padding(top = 10.dp, bottom = 12.dp)) { BoutonLarge(if (i < l.lastIndex) "Suivant" else "Terminer") { i++; repondu = false; if (i >= l.size) fini() } }
    }
}

@Composable
fun Revision(e: Etat, nav: Nav) {
    val ids = rememberSaveable { ArrayList(melanger(e.dues())) }; val toutes = remember { e.posables }; val cours = remember { e.contenu.questions.associateBy { it.id } }
    val l = remember { ids.mapNotNull { id -> cours[id] ?: e.fiche(id)?.let { question(it, toutes) } }.take(12) }
    Suite("Révision", l, "Rien à revoir aujourd’hui.", nav, { e.depot.marquer("revision") }) { q, fin ->
        if (q is Question) {
            val d = e.contenu.dossier(q.cours)
            Box(Modifier.clickable(role = Role.Button) { nav.aller("dossier-${d.id}") }.padding(vertical = 6.dp)) { Doux(d.titre, Styles.corps.copy(textDecoration = TextDecoration.Underline)) }
            Controle(e, q, suite = fin)
        } else if (q is fr.girouette.QuestionFiche) {
            val f = q.f; val x = listOfNotNull(if (f.an != null) annee(f) else null, f.x.ifEmpty { null }).joinToString(". ").ifEmpty { f.s }
            consigne(f)?.let { Doux(it) }
            Interroger(q.enonce, remember(q) { q.choix.map { Option(it, it == q.bonne, x) } }, ordonne = true) { ok -> e.depot.noter(f.id, ok); fin(ok) }
        }
    }
}
val fr.girouette.QuestionFiche.enonce get() = f.s
fun consigne(f: fr.girouette.Fiche) = if (f.an != null) "En quelle année ?" else if (f.force != null) "À quelle force Beaufort ?" else if (f.ex != null) "En anglais ?" else if (f.faux != null) null else "Quel est le terme ?"

@Composable
fun SerieCalculs(e: Etat, nav: Nav) {
    val l = rememberSaveable { ArrayList(e.calculsDuJour()) }
    Suite("Applications numériques", l, "", nav, { e.depot.marquer("calculs") }) { id, fin -> Calcul(e, id, fin) }
}
