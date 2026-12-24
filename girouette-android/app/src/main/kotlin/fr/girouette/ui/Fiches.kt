package fr.girouette.ui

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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.intl.LocaleList
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import fr.girouette.*

private val GROUPES = listOf(
    "Mes fiches", "Vent : lidar et prévision", "Vent : phénomènes et mécanismes", "Vent : échelle de Beaufort", "Vent : vocabulaire de base", "Anglais : mesure et prévision", "Anglais : général",
    "Antiquité", "Moyen Âge", "Temps modernes", "Époque contemporaine", "Époques : notions",
)
private fun groupe(f: Fiche) = when {
    f.perso -> "Mes fiches"
    f.base -> "Vent : vocabulaire de base"
    f.th == "vent" -> if (f.force != null) "Vent : échelle de Beaufort" else if (f.id.startsWith("v-m-")) "Vent : lidar et prévision" else "Vent : phénomènes et mécanismes"
    f.th == "anglais" -> if (f.id.startsWith("a-m-")) "Anglais : mesure et prévision" else "Anglais : général"
    f.an == null -> "Époques : notions"
    f.an < 476 -> "Antiquité"; f.an < 1492 -> "Moyen Âge"; f.an < 1789 -> "Temps modernes"; else -> "Époque contemporaine"
}
/** Texte simplifié pour la recherche : sans accents, « oe » pour « œ ». */
private fun simple(t: String) = sansAccent(t).replace("œ", "oe").replace('’', '\'').replace('\u00a0', ' ')

@Composable
fun EcranFiches(e: Etat, nav: Nav) {
    val c = LocalCouleurs.current; var th by rememberSaveable { mutableStateOf("tout") }; var texte by rememberSaveable { mutableStateOf("") }; var ouvertes by rememberSaveable { mutableStateOf(listOf<String>()) }
    val toutes = e.toutes; val index = remember(toutes) { toutes.associate { it.id to simple(listOf(reponse(it), it.s, it.x, it.ex.orEmpty()).joinToString(" ")) } }
    val groupes = remember(toutes, th, texte) { val mots = simple(texte).split(' ').filter { it.isNotEmpty() }; toutes.filter { f -> (th == "tout" || f.th == th) && mots.all { it in index.getValue(f.id) } }.groupBy(::groupe).toSortedMap(compareBy(GROUPES::indexOf)) }
    LazyColumn(Modifier.fillMaxSize()) {
        item("tete") {
            Page {
                Row(Modifier.fillMaxWidth().padding(top = 20.dp), Arrangement.SpaceBetween, Alignment.CenterVertically) { Titre("Fiches", Styles.h1); Bouton("Ajouter", principal = true) { nav.aller("fiche-nouvelle-${if (th == "tout") "libre" else th}") } }
                Espace(14.dp); Champ(texte, { texte = it }, Modifier.semantics { contentDescription = "Chercher dans les fiches" }, "Chercher un mot, une date…", clavier = KeyboardOptions(imeAction = ImeAction.Search)); Espace(6.dp)
                Puces(listOf("tout" to "Tout") + e.contenu.themes.map { it.id to it.court }, th) { th = it }
                if (groupes.isEmpty()) { Espace(18.dp); Texte(if (texte.isNotBlank()) "Rien ne correspond. Essaie un autre mot, ou ajoute la fiche." else "Aucune fiche ici pour l’instant. À partir de quatre fiches, elles entrent dans Rafale et Correspondances.") }
            }
        }
        for ((g, l) in groupes) {
            item("g-$g") { Page { Espace(24.dp); Titre(g, Styles.rang); Espace(6.dp); Filet(c.encre) } }
            items(l, { it.id }) { f ->
                val ouverte = f.id in ouvertes; val n = e.depot.progres.mem[f.id]?.n
                Page {
                    Column(Modifier.fillMaxWidth().clickable(role = Role.Button) { ouvertes = if (ouverte) ouvertes - f.id else ouvertes + f.id }.semantics { stateDescription = if (ouverte) "Dépliée" else "Repliée" }.padding(vertical = 13.dp), Arrangement.spacedBy(2.dp)) {
                        Row(horizontalArrangement = Arrangement.spacedBy(14.dp)) { Texte(reponse(f), Styles.rang.copy(fontSize = 20.sp, lineHeight = 25.sp), modifier = Modifier.weight(1f).alignByBaseline()); if (n != null) Doux(if (n >= ACQUIS) "Acquise" else "En cours", Styles.petit, Modifier.alignByBaseline()) }
                        Doux(f.s)
                    }
                    if (ouverte) Column(Modifier.padding(bottom = 18.dp), Arrangement.spacedBy(10.dp)) {
                        if (f.ex != null) { val m = mot(f); Texte(buildAnnotatedString { withStyle(SpanStyle(fontStyle = FontStyle.Italic, localeList = LocaleList("en"))) { append(m.avant); withStyle(SpanStyle(color = c.accent)) { append(m.mot) }; append(m.apres) } }, Styles.rang.copy(fontWeight = FontWeight.Normal, fontSize = 18.sp, lineHeight = 26.sp)) }
                        if (f.x.isNotEmpty()) Texte(f.x) else if (f.ex == null) Doux("Pas d’explication pour cette fiche.")
                        if (f.perso) Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) { Bouton("Modifier") { nav.aller("fiche-${f.id}") }; Bouton("Supprimer") { e.depot.retirer(f.id); nav.avis = Avis("Fiche supprimée.", "Annuler") { e.depot.mettre(f) } } }
                    }
                    Filet()
                }
            }
        }
        item("fin") { Espace(30.dp) }
    }
}

@Composable
private fun Etiquette(nom: String, note: String = "", champ: @Composable () -> Unit) = Column(Modifier.padding(bottom = 14.dp), Arrangement.spacedBy(5.dp)) { Texte(nom, Styles.fort); if (note.isNotEmpty()) Doux(note, Styles.moyen); champ() }

/** `cle` : identifiant d'une fiche à modifier, ou « nouvelle-<sujet> ». */
@Composable
fun EditerFiche(e: Etat, cle: String, nav: Nav) = Defilant {
    val f = remember { if (cle.startsWith("nouvelle")) null else e.depot.fiches.firstOrNull { it.id == cle } }; val couleurs = LocalCouleurs.current
    var th by rememberSaveable { mutableStateOf(f?.th ?: cle.substringAfter('-')) }; var t by rememberSaveable { mutableStateOf(f?.t.orEmpty()) }; var s by rememberSaveable { mutableStateOf(f?.s.orEmpty()) }; var x by rememberSaveable { mutableStateOf(f?.x.orEmpty()) }; var an by rememberSaveable { mutableStateOf(f?.an?.toString().orEmpty()) }
    var lot by rememberSaveable { mutableStateOf("") }; var parLot by rememberSaveable { mutableStateOf(false) }; var erreur by rememberSaveable { mutableStateOf("") }
    fun enregistrer() {
        if (parLot) {
            val lignes = lot.lines().map { it.trim() }.filter { it.isNotEmpty() }.map { Regex("^(.+?)\\s*[=\\t]\\s*(.+)$").find(it)?.destructured }
            if (lignes.isEmpty() || lignes.any { it == null }) { erreur = "Chaque ligne doit contenir un signe = entre la réponse et la définition."; return }
            for ((a, b) in lignes.filterNotNull()) e.depot.mettre(Fiche("", th, a, b))
            nav.avis = Avis(if (lignes.size > 1) "${lignes.size} fiches ajoutées." else "Fiche ajoutée."); return nav.retour()
        }
        val date = th == "epoques" && an.isNotBlank(); val annee = an.trim().replace('−', '-').toIntOrNull()
        if (s.isBlank() || (!date && t.isBlank())) { erreur = "Il manque la question ou la réponse."; return }
        if (date && (annee == null || annee == 0)) { erreur = "Écris l’année en chiffres, par exemple 1492, ou -52 pour 52 av. J.-C."; return }
        e.depot.mettre(Fiche(f?.id.orEmpty(), th, t, s, x, an = if (date) annee else null)); nav.avis = Avis(if (f != null) "Fiche modifiée." else "Fiche ajoutée."); nav.retour()
    }
    Retour { nav.retour() }
    Titre(if (f != null) "Modifier la fiche" else "Nouvelle fiche", Styles.h1); Espace(18.dp)
    Etiquette("Sujet") { Puces(e.contenu.themes.map { it.id to it.court }, th) { th = it } }
    if (f == null) Etiquette("Ajout") { Puces(listOf(false to "Une fiche", true to "Plusieurs d’un coup"), parLot) { parLot = it; erreur = "" } }
    if (parLot) Etiquette("Liste", "Une fiche par ligne : réponse = définition") { Champ(lot, { lot = it }, indice = "to linger = s’attarder\nto soar = monter en flèche", lignes = 6) }
    else {
        Etiquette(if (th == "anglais") "En français" else "Question ou définition") { Champ(s, { s = it.take(160) }, lignes = 2) }
        Etiquette(if (th == "anglais") "En anglais" else "Réponse") { Champ(t, { t = it.take(80) }) }
        if (th == "epoques") Etiquette("Année", "Pour un événement daté ; il entre alors dans la Chronologie") { Champ(an, { an = it }, indice = "1492 ou -52") }
        Etiquette("Explication", "Facultatif") { Champ(x, { x = it.take(400) }, lignes = 2) }
    }
    if (erreur.isNotEmpty()) { Texte(erreur, Styles.fort, couleurs.accent, Modifier.annonce()); Espace(12.dp) }
    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) { Bouton("Annuler", Modifier.weight(1f)) { nav.retour() }; Bouton("Enregistrer", Modifier.weight(1f), principal = true, clic = ::enregistrer) }
    Espace(36.dp)
}

/** Copier ou reprendre ses progrès : depuis la version web, ou vers un autre téléphone. */
@Suppress("DEPRECATION")
@Composable
fun Transfert(e: Etat, nav: Nav) = Defilant {
    val presse = LocalClipboardManager.current
    Retour { nav.retour() }
    Titre("Transférer mes progrès", Styles.h1); Espace(20.dp)
    Titre("Reprendre des progrès"); Espace(8.dp)
    Texte("Dans la version web, touche « Transférer mes progrès » en bas de l’écran Aujourd’hui, puis « Copier ». Reviens ici et ajoute-les : rien n’est perdu de ce que tu as déjà fait dans l’app.", Styles.lecture); Espace(14.dp)
    BoutonLarge("Coller et ajouter") { nav.avis = Avis(if (e.depot.importer(presse.getText()?.text.orEmpty())) "Progrès ajoutés." else "Le presse-papiers ne contient pas de progrès Girouette.") }
    Espace(32.dp); Titre("Envoyer vers un autre téléphone"); Espace(8.dp)
    Texte("Copie tes progrès et tes fiches, envoie-les par le moyen de ton choix, puis colle-les dans cet écran sur l’autre téléphone.", Styles.lecture); Espace(14.dp)
    BoutonLarge("Copier mes progrès", principal = false) { presse.setText(AnnotatedString(e.depot.exporter())); nav.avis = Avis("Progrès copiés.") }
    Espace(36.dp)
}
