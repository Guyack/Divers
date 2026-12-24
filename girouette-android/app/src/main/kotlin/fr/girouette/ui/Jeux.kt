package fr.girouette.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.toMutableStateList
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextMeasurer
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.intl.LocaleList
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import fr.girouette.*
import kotlinx.coroutines.delay
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.random.Random

/** Ce qu'un exercice reçoit : des fiches, et de quoi annoncer réponses, avancement et fin. */
class Partie(val e: Etat, val fiches: List<Fiche>, val repondre: (Fiche, Boolean) -> Unit, val avancer: (Float, String) -> Unit, val fin: (score: Int, total: Int, unite: String) -> Unit) {
    val toutes = e.posables; val memoire = e.depot.progres.mem; val auj = jour()
    fun finir(bons: Int, total: Int) = fin(bons, total, "bonnes réponses")
}
@Composable
fun Jouer(jeu: String, p: Partie) = when (jeu) {
    "rafale" -> Rafale(p); "paires" -> Paires(p); "souffle" -> EtatMer(p); "isobares" -> Isobares(p); "frise" -> Chronologie(p); else -> MotJuste(p)
}

/** Le haut de l'exercice en haut, les réponses en bas de l'écran ; le tout défile si la place manque. `montrer` change : on amène le bas à l'écran. */
@Composable
private fun Plateau(montrer: Any? = null, centre: Boolean = false, haut: @Composable ColumnScope.() -> Unit, bas: @Composable ColumnScope.() -> Unit) = BoxWithConstraints(Modifier.fillMaxSize()) {
    Page(Modifier.verticalScroll(rememberScrollState())) {
        Column(Modifier.heightIn(min = this@BoxWithConstraints.maxHeight).padding(top = 14.dp, bottom = 20.dp), Arrangement.SpaceBetween) {
            if (centre) Espace(1.dp)
            Column(verticalArrangement = Arrangement.spacedBy(14.dp), content = haut)
            key(montrer) { Montrer(montrer != null) { Column(Modifier.padding(top = 20.dp), Arrangement.spacedBy(14.dp), content = bas) } }
        }
    }
}
@Composable
private fun Suivant(dernier: Boolean, clic: () -> Unit) = BoutonLarge(if (dernier) "Voir le bilan" else "Suivant", clic = clic)

// --- Rafale ---
@Composable
private fun Rafale(p: Partie) {
    val duree = 60f; val file = remember { choisir(p.fiches, p.memoire, p.auj, 60).toMutableList() }
    fun tirer(): QuestionFiche? { repeat(80) { if (file.isEmpty()) file += melanger(p.fiches); if (file.isEmpty()) return null; question(file.removeAt(0), p.toutes)?.let { return it } }; return null }
    var q by remember { mutableStateOf(tirer()) }; var choisi by remember { mutableIntStateOf(-1) }; var reste by remember { mutableFloatStateOf(duree) }; var bons by remember { mutableIntStateOf(0) }; var faits by remember { mutableIntStateOf(0) }
    LaunchedEffect(Unit) {
        var avant = 0L
        while (reste > 0 && q != null) {
            withFrameNanos { t -> if (avant != 0L && choisi < 0) reste -= min(0.25f, (t - avant) / 1e9f); avant = t } // le temps s'arrête pendant la correction et en arrière-plan
            p.avancer(reste / duree, "${ceil(reste.coerceAtLeast(0f)).toInt()} s"); delay(80)
        }
        p.finir(bons, faits)
    }
    val x = q ?: return
    LaunchedEffect(x, choisi) { if (choisi >= 0) { delay(if (x.choix[choisi] == x.bonne) 380 else 1900); q = tirer(); choisi = -1 } }
    Plateau(centre = true, haut = { consigne(x.f)?.let { Doux(it) }; Titre(x.f.s, Styles.h2.copy(fontSize = 29.sp, lineHeight = 34.sp)) }) {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            x.choix.forEachIndexed { i, t ->
                val teinte = if (choisi < 0) null else if (t == x.bonne) BON else if (i == choisi) MAUVAIS else null
                Bouton(t, Modifier.fillMaxWidth().heightIn(min = 56.dp), actif = choisi < 0, centre = false, fond = teinte, encre = teinte?.let { Color.White }) { faits++; val ok = t == x.bonne; if (ok) bons++; p.repondre(x.f, ok); choisi = i }
            }
        }
    }
}

// --- Correspondances ---
@Composable
private fun Paires(p: Partie) {
    var manche by remember { mutableIntStateOf(0) }; var bons by remember { mutableIntStateOf(0) }; var total by remember { mutableIntStateOf(0) }
    key(manche) {
        val tirage = remember { paires(p.fiches, p.memoire, p.auj, 7) }; val l = remember { tirage.take(5) }
        LaunchedEffect(Unit) { if (l.isEmpty()) p.finir(bons, total) else total += l.size }
        val gauches = remember { melanger(l) }; val droites = remember { melanger(tirage) }; val trouves = remember { mutableStateListOf<Fiche>() }; val rates = remember { mutableSetOf<Fiche>() }
        var g by remember { mutableStateOf<Fiche?>(null) }; var d by remember { mutableStateOf<Fiche?>(null) }
        var info by remember { mutableStateOf(if (tirage.size > 6) "Associe les deux colonnes. Deux propositions à droite sont de trop." else "Associe les deux colonnes.") }
        fun comparer() {
            val a = g ?: return; val b = d ?: return; g = null; d = null
            if (a != b) { rates += a; info = "Non."; return }
            trouves += a; val ok = a !in rates; if (ok) bons++; p.repondre(a, ok); info = "${reponse(a)} : ${a.x.ifEmpty { a.s }}"
            p.avancer((manche + trouves.size.toFloat() / l.size) / 2, "$bons")
        }
        val fini = l.isNotEmpty() && trouves.size == l.size
        Plateau(if (fini) manche else null, haut = {
            Doux(info, modifier = Modifier.heightIn(min = 72.dp).annonce())
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Column(Modifier.weight(2f), Arrangement.spacedBy(7.dp)) { for (f in gauches) Carton(reponse(f), g == f, f in trouves, fini) { g = if (g == f) null else f; comparer() } }
                Column(Modifier.weight(3f), Arrangement.spacedBy(7.dp)) { for (f in droites) Carton(f.s, d == f, f in trouves, fini) { d = if (d == f) null else f; comparer() } }
            }
        }) { if (fini) Suivant(manche == 1) { if (manche == 1) p.finir(bons, total) else manche++ } }
    }
}
@Composable
private fun Carton(t: String, choisi: Boolean, trouve: Boolean, fini: Boolean, clic: () -> Unit) {
    val c = LocalCouleurs.current; val coin = androidx.compose.foundation.shape.RoundedCornerShape(3.dp); val fond = if (trouve) c.creux else if (choisi) c.plein else c.fond
    Box(Modifier.fillMaxWidth().clip(coin).background(fond).border(1.dp, if (trouve) c.creux else if (choisi) c.plein else c.trait, coin).clickable(!trouve && !fini, role = Role.Button, onClick = clic).heightIn(min = 56.dp).padding(horizontal = 10.dp, vertical = 8.dp), Alignment.CenterStart) {
        Texte(t, Styles.moyen.copy(fontWeight = FontWeight.Medium, lineHeight = 19.sp), if (trouve) c.doux else if (choisi) c.surPlein else c.encre)
    }
}

// --- État de la mer ---
@Composable
private fun EtatMer(p: Partie) {
    val l = remember { choisir(p.toutes.filter { it.force != null }, p.memoire, p.auj, 6) }; var i by remember { mutableIntStateOf(0) }; var points by remember { mutableIntStateOf(0) }; val hauteur = LocalConfiguration.current.screenHeightDp
    key(i) {
        val f = l[i]; val b = p.e.contenu.beaufort[f.force!!]; var force by remember { mutableIntStateOf(6) }; var indice by remember { mutableStateOf(false) }; var valide by remember { mutableStateOf(false) }; val dernier = i == l.lastIndex
        Column(Modifier.fillMaxSize()) {
            Page(Modifier.padding(vertical = 10.dp)) { Titre("Estime la force du vent") }
            SceneMer(f.force, b.vagues, Modifier.fillMaxWidth().height((hauteur * 0.38f).coerceIn(200f, 360f).dp))
            Box(Modifier.weight(1f)) {
                Plateau(if (valide) i else null, haut = {
                    Doux("Le chalutier mesure 20 m.")
                    if (valide) {
                        val e = abs(force - f.force)
                        Correction(e < 2, if (e == 0) "Exact." else if (e == 1) "À un degré près : tu as répondu $force." else "Non, tu as répondu $force.") {
                            Texte("Force ${f.force}, ${b.nom.lowercase()}", Styles.fort); Texte("${b.noeuds}, ${b.vitesse}. Vagues au large : ${if (b.vagues > 0) "environ ${court(b.vagues)} m" else "aucune"}."); Texte("En mer : ${b.mer}"); Texte("À terre : ${b.terre}")
                        }
                    } else if (indice) Doux(b.mer) else Bouton("Lire la description officielle", Modifier.fillMaxWidth(), discret = true) { indice = true }
                }) {
                    if (valide) Suivant(dernier) { if (dernier) p.fin(points, l.size * 2, "points") else i++ }
                    else {
                        Column {
                            Texte("Force $force", Styles.h2, modifier = Modifier.annonce()); Curseur(force, 12, "Force Beaufort", "Force $force") { force = it }
                            Row(Modifier.fillMaxWidth().padding(horizontal = 6.dp), Arrangement.SpaceBetween) { for (n in 0..12 step 2) Doux("$n", Styles.petit) }
                        }
                        BoutonLarge("Valider") {
                            val e = abs(force - f.force); points += if (e == 0) 2 else if (e == 1) 1 else 0
                            if (e != 1) p.repondre(f, e == 0)
                            valide = true; p.avancer((i + 1f) / l.size, "$points")
                        }
                    }
                }
            }
        }
    }
}

// --- Isobares ---
private class Reponse(val ok: Boolean, val texte: String)
@Composable
private fun Commentaire(r: Reponse) = Correction(r.ok, if (r.ok) "Exact." else "Non.") { Texte(r.texte) }
@Composable
private fun Isobares(p: Partie) {
    val types = remember { melanger(listOf("bas", "haut")) + listOf("fort", "barbule", "barbule", "sud") }; var i by remember { mutableIntStateOf(0) }; var bons by remember { mutableIntStateOf(0) }
    key(i) {
        var r by remember { mutableStateOf<Reponse?>(null) }; val dernier = i == types.lastIndex
        fun repondre(f: String, ok: Boolean, texte: String) { if (r != null) return; if (ok) bons++; p.repondre(p.e.contenu.fiche(f), ok); r = Reponse(ok, texte); p.avancer((i + 1f) / types.size, "$bons") }
        val bas: @Composable ColumnScope.() -> Unit = { if (r != null) Suivant(dernier) { if (dernier) p.finir(bons, types.size) else i++ } }
        when (types[i]) { "barbule" -> Barbule(r, bas, ::repondre); "fort" -> PlusFort(r, bas, ::repondre); else -> Direction(types[i], r, bas, ::repondre) }
    }
}
private val VRAI = Color(0xFF2C9A6C)
private val FAUX = Color(0xFFE0714F)
private fun DrawScope.lettre(m: TextMeasurer, t: String, x: Float, y: Float, taille: Float, encre: Color, serif: Boolean = false, u: Float) {
    val r = m.measure(t, androidx.compose.ui.text.TextStyle(fontFamily = if (serif) Titrage else Sans, fontWeight = if (serif) FontWeight.Medium else FontWeight.SemiBold, fontSize = (taille * u).toSp()))
    drawText(r, encre, Offset(x * u - r.size.width / 2, y * u - r.size.height / 2))
}
/** Carte carrée de 100 unités : isobares tous les 4 hPa, centres, puis ce que l'exercice ajoute. Les cibles se touchent. */
@Composable
private fun CarteMeteo(carte: Carte, repondu: Boolean, cibles: List<Triple<Float, Float, String>>, rayon: Float, clic: (Int) -> Unit, dessin: DrawScope.(Float, TextMeasurer) -> Unit) {
    val c = LocalCouleurs.current; val mesure = rememberTextMeasurer(); val iso = remember(carte) { (988..1036 step 4).map { it to carte.isobare(it.toDouble()) } }; val h = LocalConfiguration.current.screenHeightDp
    Box(Modifier.fillMaxWidth(), Alignment.Center) {
        BoxWithConstraints(Modifier.widthIn(max = (h * 0.52f).dp).fillMaxWidth().aspectRatio(1f).background(c.creux)) {
            Canvas(Modifier.fillMaxSize().semantics { contentDescription = "Carte des pressions" }) {
                val u = size.width / 100; val trait = if (c.nuit) Color(0xFF7F9D96) else Color(0xFF5D7A76)
                for ((v, l) in iso) for (s in l) drawLine(trait, Offset(s[0] * size.width, s[1] * size.width), Offset(s[2] * size.width, s[3] * size.width), (if (v % 20 == 0) 0.8f else 0.35f) * u)
                for ((k, nom) in listOf(carte.bas to "D", carte.haut to "A")) { val x = k.x.toFloat() * 100; val y = k.y.toFloat() * 100; lettre(mesure, nom, x, y - 1.5f, 10f, c.encre, true, u); lettre(mesure, "${carte.pression(k.x, k.y).roundToInt()}", x, y + 5, 3.8f, c.encre, u = u) }
                dessin(u, mesure)
            }
            if (repondu) Souffle(carte, Modifier.fillMaxSize())
            val cote = maxWidth
            if (!repondu) cibles.forEachIndexed { i, (x, y, nom) -> Box(Modifier.offset(cote * ((x - rayon) / 100), cote * ((y - rayon) / 100)).size(cote * (rayon / 50)).clip(CircleShape).clickable(role = Role.Button) { clic(i) }.semantics { contentDescription = nom }) }
        }
    }
}
@Composable
private fun PlusFort(r: Reponse?, bas: @Composable ColumnScope.() -> Unit, repondre: (String, Boolean, String) -> Unit) {
    val c = LocalCouleurs.current; val repondu = r != null; val (carte, x) = remember { var k: Carte; var t: Pair<List<Pt>, Int>?; do { k = creerCarte(); t = troisPoints(k) } while (t == null); k to t }; val (pts, bon) = x; var choisi by remember { mutableIntStateOf(-1) }
    Plateau(if (repondu) 1 else null, haut = {
        Titre("Où le vent est-il le plus fort ?")
        CarteMeteo(carte, repondu, pts.mapIndexed { i, q -> Triple(q.x.toFloat() * 100, q.y.toFloat() * 100, "Point ${i + 1}") }, 9f, { choisi = it; repondre("vq-serrees", it == bon, "Le vent est le plus fort là où les isobares sont les plus serrées : la force du gradient de pression y est maximale.") }) { u, m ->
            pts.forEachIndexed { i, q ->
                val o = Offset(q.x.toFloat() * 100 * u, q.y.toFloat() * 100 * u); val fond = if (repondu && i == bon) VRAI else if (repondu && i == choisi) FAUX else c.fond
                drawCircle(fond, 5 * u, o); drawCircle(c.encre, 5 * u, o, style = Stroke(0.7f * u)); lettre(m, "${i + 1}", q.x.toFloat() * 100, q.y.toFloat() * 100, 5.4f, if (fond == c.fond) c.encre else Color.White, u = u)
            }
        }
        if (r != null) Commentaire(r) else Doux("Isobares tous les 4 hPa. Choisis un des trois points.")
    }, bas = bas)
}
@Composable
private fun Direction(type: String, r: Reponse?, bas: @Composable ColumnScope.() -> Unit, repondre: (String, Boolean, String) -> Unit) {
    val c = LocalCouleurs.current; val repondu = r != null; val sud = type == "sud"; val basse = remember { if (sud) Random.nextBoolean() else type == "bas" }; val carte = remember { creerCarte(sud = sud) }; val q = remember { pointAutour(carte, basse) }
    val x = q.first.toFloat() * 100; val y = q.second.toFloat() * 100; val vrai = carte.vent(q.first, q.second); val ordre = remember { melanger(listOf(0, 1, 2, 3)) }; var choisi by remember { mutableIntStateOf(-1) }
    fun angle(k: Int) = vrai + k * PI / 2
    val caps = listOf("la droite", "le bas", "la gauche", "le haut")
    Plateau(if (repondu) 1 else null, haut = {
        Titre("Hémisphère ${if (sud) "sud" else "nord"} : direction du vent en ce point ?")
        CarteMeteo(carte, repondu, ordre.map { k -> Triple(x + 12 * cos(angle(k)).toFloat(), y + 12 * sin(angle(k)).toFloat(), "Flèche vers ${caps[(((angle(k) / (PI / 2)).roundToInt() % 4) + 4) % 4]}") }, 8.6f, { n ->
            choisi = ordre[n]; val sens = if (basse != sud) "le sens inverse des aiguilles d’une montre" else "le sens des aiguilles d’une montre"
            repondre(if (sud) "v-coriolis" else if (basse) "vq-dep-nord" else "vq-anti-nord", choisi == 0, "${if (sud) "Dans l’hémisphère sud, tout s’inverse : le" else "Le"} vent tourne autour ${if (basse) "de la dépression" else "de l’anticyclone"} dans $sens, en ${if (basse) "rentrant un peu vers le centre" else "s’en écartant un peu"}.")
        }) { u, _ ->
            for (k in 0..3) {
                val a = cos(angle(k)).toFloat(); val b = sin(angle(k)).toFloat(); val f = Path()
                listOf(4f to -0.6f, 12f to -0.6f, 12f to -2.8f, 18f to 0f, 12f to 2.8f, 12f to 0.6f, 4f to 0.6f).forEachIndexed { i, (long, large) -> val px = (x + a * long - b * large) * u; val py = (y + b * long + a * large) * u; if (i == 0) f.moveTo(px, py) else f.lineTo(px, py) }; f.close()
                drawPath(f, if (repondu && k == 0) VRAI else if (repondu && k == choisi) FAUX else c.fond); drawPath(f, c.encre, style = Stroke(0.7f * u, join = StrokeJoin.Round))
            }
            drawCircle(c.encre, 1.6f * u, Offset(x * u, y * u))
        }
        if (r != null) Commentaire(r) else Doux("Vent près du sol, frottement compris. Choisis une flèche.")
    }, bas = bas)
}
/** La hampe va vers l'origine du vent, les traits sont du côté des basses pressions. */
@Composable
private fun Barbule(r: Reponse?, bas: @Composable ColumnScope.() -> Unit, repondre: (String, Boolean, String) -> Unit) {
    val c = LocalCouleurs.current; val repondu = r != null; val mesure = rememberTextMeasurer(); val cap = remember { Random.nextInt(8) }; val v = remember { 5 * (2 + Random.nextInt(14)) }; var choisi by remember { mutableIntStateOf(-1) }
    fun nom(k: Int, w: Int) = "${CAPS[(k + 8) % 8]}, $w nœuds".replaceFirstChar { it.uppercase() }
    val w = v + if (v % 10 != 0) 5 else -5; val bonne = nom(cap, v); val choix = remember { melanger(listOf(bonne, nom(cap + 4, v), nom(cap, w), nom(cap + 4, w))) }
    Plateau(if (repondu) 1 else null, haut = {
        Titre("Quel vent indique cette station ?")
        Box(Modifier.fillMaxWidth(), Alignment.Center) {
            Canvas(Modifier.size(240.dp).background(c.creux).semantics { contentDescription = "Symbole de vent à une station" }) {
                val u = size.width / 100; val o = Offset(sin(cap * PI / 4).toFloat(), -cos(cap * PI / 4).toFloat()); val cote = Offset(-o.y, o.x); fun en(d: Float, e: Float) = Offset((50 + o.x * d + cote.x * e) * u, (50 + o.y * d + cote.y * e) * u)
                val fin = if (c.nuit) Color(0xFF7F9D96) else Color(0xFF5D7A76); drawLine(fin, Offset(50 * u, 6 * u), Offset(50 * u, 94 * u), 0.35f * u); drawLine(fin, Offset(6 * u, 50 * u), Offset(94 * u, 50 * u), 0.35f * u); lettre(mesure, "N", 54f, 7f, 5.4f, c.encre, u = u)
                val (fanions, grandes, petites) = barbules(v); var d = 36f; fun trait(a: Offset, b: Offset) = drawLine(c.encre, a, b, 1.3f * u)
                trait(en(3f, 0f), en(36f, 0f))
                repeat(fanions) { drawPath(Path().apply { en(d, 0f).let { moveTo(it.x, it.y) }; en(d, 14f).let { lineTo(it.x, it.y) }; en(d - 6, 0f).let { lineTo(it.x, it.y) }; close() }, c.encre); d -= 8 }
                repeat(grandes) { trait(en(d, 0f), en(d + 4, 14f)); d -= 5 }
                if (petites > 0) { if (fanions + grandes == 0) d -= 5; trait(en(d, 0f), en(d + 2, 7f)) }
                drawCircle(c.fond, 3 * u, center); drawCircle(c.encre, 3 * u, center, style = Stroke(0.7f * u))
            }
        }
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            choix.forEachIndexed { i, t ->
                val teinte = if (!repondu) null else if (t == bonne) BON else if (i == choisi) MAUVAIS else null
                Bouton(t, Modifier.fillMaxWidth(), actif = !repondu, centre = false, fond = teinte, encre = teinte?.let { Color.White }) { choisi = i; repondre("vq-barbule", t == bonne, "La hampe pointe vers l’origine du vent. Fanion : 50 nœuds, grande barbule : 10, petite : 5.") }
            }
        }
        if (r != null) Commentaire(r)
    }, bas = bas)
}

// --- Chronologie ---
@Composable
private fun Chronologie(p: Partie) {
    val c = LocalCouleurs.current
    val pris = remember { val l = mutableListOf<Fiche>(); for (f in choisir(p.toutes.filter { it.an != null }, p.memoire, p.auj, 999)) { if (l.all { abs(it.an!! - f.an!!) > 12 }) l += f; if (l.size == 8) break }; l.toMutableStateList() }
    val poses = remember { mutableStateListOf(pris.removeAt(pris.lastIndex)) }; val total = remember { pris.size }; var bons by remember { mutableIntStateOf(0) }; var dernier by remember { mutableStateOf<Pair<Fiche, Boolean>?>(null) }
    val f = pris.firstOrNull(); val defile = rememberScrollState()
    LaunchedEffect(dernier) { defile.animateScrollTo(0) }
    fun poser(n: Int) {
        val x = pris.first(); val ok = (n == 0 || poses[n - 1].an!! < x.an!!) && (n == poses.size || poses[n].an!! > x.an!!)
        if (ok) bons++; p.repondre(x, ok); pris.removeAt(0); poses += x; poses.sortBy { it.an }; dernier = x to ok; p.avancer(1 - pris.size.toFloat() / total, "$bons")
    }
    Column(Modifier.fillMaxSize()) {
        if (f != null) Page { Column(Modifier.padding(top = 12.dp, bottom = 12.dp), Arrangement.spacedBy(6.dp)) { Doux("À situer"); Titre(f.s, Styles.h2.copy(fontSize = 25.sp, lineHeight = 30.sp)) }; Filet(c.encre) }
        Page(Modifier.weight(1f).verticalScroll(defile)) {
            Espace(14.dp)
            dernier?.let { (x, ok) -> Correction(ok, "${if (ok) "Exact" else "Non"} : ${annee(x)}", filet = f == null) { Texte(x.x) }; Espace(14.dp) }
            poses.forEachIndexed { n, g ->
                if (f != null) Place(if (n == 0) "Avant" else "Entre") { poser(n) }
                val juste = dernier?.takeIf { it.first == g }?.second; val teinte = if (juste == null) Color.Transparent else if (juste) BON else MAUVAIS; val encre = if (juste == null) c.encre else Color.White
                Row(Modifier.fillMaxWidth().background(teinte).padding(10.dp), Arrangement.spacedBy(12.dp)) { Texte(annee(g), Styles.fort, encre, Modifier.width(112.dp)); Texte(g.s, couleur = encre, modifier = Modifier.weight(1f)) }
            }
            if (f != null) Place("Après") { poser(poses.size) } else { Espace(20.dp); Suivant(true) { p.finir(bons, total) } }
            Espace(24.dp)
        }
    }
}
@Composable
private fun Place(nom: String, clic: () -> Unit) {
    val c = LocalCouleurs.current
    Box(Modifier.fillMaxWidth().padding(vertical = 1.dp).drawBehind { drawRoundRect(c.trait, cornerRadius = CornerRadius(3.dp.toPx()), style = Stroke(1.dp.toPx(), pathEffect = PathEffect.dashPathEffect(floatArrayOf(5.dp.toPx(), 4.dp.toPx())))) }.clickable(role = Role.Button, onClick = clic).height(48.dp), Alignment.Center) { Doux(nom, Styles.petit) }
}

// --- Mot juste ---
@Composable
private fun MotJuste(p: Partie) {
    val l = remember { choisir(p.toutes.filter(::composable), p.memoire, p.auj, 6) }; var i by remember { mutableIntStateOf(0) }; var bons by remember { mutableIntStateOf(0) }; val c = LocalCouleurs.current
    key(i) {
        val f = l[i]; val t = remember { mot(f) }; var montre by remember { mutableIntStateOf(1) }; var essais by remember { mutableIntStateOf(0) }; var fini by remember { mutableStateOf<Boolean?>(null) }; var saisi by remember { mutableStateOf("") }; var avis by remember { mutableStateOf("") }
        val lettres = t.mot.count { it.isLetterOrDigit() }; val dernier = i == l.lastIndex; val focus = remember { FocusRequester() }
        fun conclure(ok: Boolean) { fini = ok; if (ok) bons++; p.repondre(f, ok); p.avancer((i + 1f) / l.size, "$bons") }
        fun verifier() {
            val article = Regex("^(to|an?) "); val v = saisie(saisi); if (v.isEmpty()) return
            if (v == saisie(t.mot) || f.aussi.any { saisie(it) == v }) return conclure(essais == 0 && montre == 1)
            if (v.replace(article, "") == saisie(f.t).replace(article, "")) { avis = "C’est le bon mot, mais pas la bonne forme pour cette phrase."; return }
            if (++essais > 1) return conclure(false)
            avis = "Non. Encore un essai."
        }
        LaunchedEffect(Unit) { delay(150); runCatching { focus.requestFocus() } }
        Plateau(if (fini != null) i else null, haut = {
            Doux(f.s)
            var n = 0; val cache = t.mot.map { ch -> if (fini != null || !ch.isLetterOrDigit() || n++ < montre) ch else '·' }.joinToString("")
            Texte(buildAnnotatedString {
                withStyle(SpanStyle(localeList = LocaleList("en"))) { append(t.avant); withStyle(SpanStyle(color = if (fini == true) c.juste else c.accent, textDecoration = TextDecoration.Underline, letterSpacing = if (fini == null) 0.06.em else 0.em)) { append(cache) }; append(t.apres) }
            }, Styles.formule.copy(fontSize = 26.sp, lineHeight = 36.sp))
            if (fini == null) {
                Champ(saisi, { saisi = it }, Modifier.focusRequester(focus).semantics { contentDescription = "Le mot manquant, en anglais" }, style = Styles.corps.copy(fontSize = 20.sp), clavier = KeyboardOptions(KeyboardCapitalization.None, autoCorrectEnabled = false, imeAction = ImeAction.Done), valider = ::verifier)
                if (avis.isNotEmpty()) Doux(avis, modifier = Modifier.annonce())
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) { Bouton("Révéler une lettre", Modifier.weight(1f)) { montre++; if (montre >= lettres) conclure(false) }; Bouton("Vérifier", Modifier.weight(1f), principal = true, clic = ::verifier) }
            } else {
                Correction(fini!!, f.t) { Texte(f.x.ifEmpty { f.s }) }
                p.e.voix?.let { v -> BoutonLarge("Écouter la phrase", principal = false) { v(t.avant + t.mot + t.apres) } }
            }
        }) { if (fini != null) Suivant(dernier) { if (dernier) p.finir(bons, l.size) else i++ } }
    }
}
