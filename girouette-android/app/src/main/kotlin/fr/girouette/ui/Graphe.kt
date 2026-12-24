package fr.girouette.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.awaitHorizontalTouchSlopOrCancellation
import androidx.compose.foundation.gestures.drag
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.FilterQuality
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Fill
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextMeasurer
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import fr.girouette.Pt
import fr.girouette.nb
import fr.girouette.suite
import kotlinx.coroutines.delay
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.round
import kotlin.math.roundToInt
import kotlin.math.sin

// Moteur des figures : repère, tracés, lecture au doigt, réglages. Les dessins sont pensés sur 360 unités de large.

/** `texte` : graduation. `lu` : valeur lue au doigt sur cet axe. `dl` : décimales à la lecture. */
class Axe(val min: Double, val max: Double, val pas: Double, val titre: String, val d: Int = 0, val dl: Int = 1, val unite: String = "", val texte: (Double) -> String = { nb(it, d) }, val lu: (Double) -> String = { nb(it, d) }) {
    val gradues get() = List(((max - min) / pas).roundToInt() + 1) { min + it * pas }
    val etendue get() = max - min
}
const val L = 360f
private const val G = 40f
private const val D = 12f
private const val H0 = 12f
private const val B = 36f

class Repere(val nom: String, val x: Axe, val y: Axe, val h: Float = 230f) {
    fun px(v: Double) = G + ((v - x.min) / x.etendue).toFloat() * (L - G - D)
    fun py(v: Double) = h - B - ((v - y.min) / y.etendue).toFloat() * (h - B - H0)
    fun valeur(o: Offset) = Pt(x.min + (o.x - G) / (L - G - D) * x.etendue, y.min + (h - B - o.y) / (h - B - H0) * y.etendue)
}
/** Plan des vitesses : même échelle sur les deux axes. */
fun plan(nom: String, xm: Double, xM: Double, ym: Double, yM: Double) = Repere(nom, Axe(xm, xM, 5.0, "Composante vers l’est (m/s)"), Axe(ym, yM, 5.0, "Composante vers le nord (m/s)"), round((yM - ym) / (xM - xm) * (L - G - D)).toFloat() + H0 + B)

enum class Trait { S1, S2, REF, BRUT }
enum class Ancre { DEBUT, MILIEU, FIN }

/** Dessine dans les unités du repère. `k` : pixels par unité. */
class Trace(private val e: DrawScope, private val r: Repere, private val c: Couleurs, private val mesure: TextMeasurer, private val k: Float) {
    private fun couleur(t: Trait) = when (t) { Trait.S1 -> c.s1; Trait.S2 -> c.s2; Trait.REF -> c.doux; Trait.BRUT -> c.doux.copy(alpha = 0.55f) }
    private fun style(t: Trait) = when (t) {
        Trait.S1, Trait.S2 -> Stroke(2 * k, cap = StrokeCap.Round, join = StrokeJoin.Round)
        Trait.REF -> Stroke(1.6f * k, join = StrokeJoin.Round, pathEffect = PathEffect.dashPathEffect(floatArrayOf(5 * k, 4 * k)))
        Trait.BRUT -> Stroke(0.7f * k)
    }
    fun o(p: Pt) = Offset(r.px(p.x) * k, r.py(p.y) * k)
    fun segment(x1: Float, y1: Float, x2: Float, y2: Float, couleur: Color, epaisseur: Float = 1f) = e.drawLine(couleur, Offset(x1 * k, y1 * k), Offset(x2 * k, y2 * k), epaisseur * k)
    fun ligne(pts: List<Pt>, t: Trait = Trait.S1) { if (pts.size < 2) return; val p = Path(); pts.forEachIndexed { i, q -> val a = o(q); if (i == 0) p.moveTo(a.x, a.y) else p.lineTo(a.x, a.y) }; e.drawPath(p, couleur(t), style = style(t)) }
    fun points(pts: List<Pt>, t: Trait = Trait.S1, rayon: Float = 4f) { for (p in pts) { e.drawCircle(c.fond, (rayon + 0.75f) * k, o(p)); e.drawCircle(couleur(t), (rayon - 0.4f) * k, o(p)) } }
    fun contour(pts: List<Pt>) { val p = Path(); pts.forEachIndexed { i, q -> val a = o(q); if (i == 0) p.moveTo(a.x, a.y) else p.lineTo(a.x, a.y) }; e.drawPath(p, c.encre, style = Stroke(1.4f * k, pathEffect = PathEffect.dashPathEffect(floatArrayOf(5 * k, 3 * k)))) }
    fun verticale(x: Double) = segment(r.px(x), H0, r.px(x), r.h - B, c.doux)
    fun horizontale(y: Double) = segment(G, r.py(y), L - D, r.py(y), c.doux)
    fun filX(x: Double) = segment(r.px(x), H0, r.px(x), r.h - B, c.encre)
    fun filY(y: Double) = segment(G, r.py(y), L - D, r.py(y), c.encre)
    fun viseur(p: Pt) = e.drawCircle(c.encre, 6 * k, o(p), style = Stroke(2 * k))
    fun fleche(a: Pt, b: Pt, t: Trait) {
        val p = o(a); val q = o(b); val u = atan2(q.y - p.y, q.x - p.x); if (hypot(q.x - p.x, q.y - p.y) < 3 * k) return
        val chemin = Path().apply { moveTo(p.x, p.y); lineTo(q.x, q.y); moveTo(q.x - 9 * k * cos(u + 0.42f), q.y - 9 * k * sin(u + 0.42f)); lineTo(q.x, q.y); lineTo(q.x - 9 * k * cos(u - 0.42f), q.y - 9 * k * sin(u - 0.42f)) }
        e.drawPath(chemin, couleur(t), style = style(t))
    }
    /** Texte dont (x, y) est le point d'ancrage sur la ligne de base, en unités de dessin. */
    fun texte(t: String, x: Float, y: Float, ancre: Ancre = Ancre.DEBUT, encre: Color = c.doux, halo: Boolean = false, gras: Boolean = false) {
        val style = Styles.petit.copy(fontSize = with(e) { (12 * k).toSp() }, lineHeight = with(e) { (15 * k).toSp() }, fontWeight = if (gras) FontWeight.Medium else FontWeight.Normal)
        val m = mesure.measure(t, style, maxLines = 1, softWrap = false); val gx = x * k - when (ancre) { Ancre.DEBUT -> 0f; Ancre.MILIEU -> m.size.width / 2f; Ancre.FIN -> m.size.width.toFloat() }
        val coin = Offset(gx, y * k - m.firstBaseline)
        if (halo) e.drawText(m, c.fond, coin, drawStyle = Stroke(4 * k, join = StrokeJoin.Round))
        e.drawText(m, encre, coin, drawStyle = Fill) // sans Fill, le trait du halo resterait actif
    }
    fun note(t: String, x: Double, y: Double, ancre: Ancre = Ancre.DEBUT, dx: Float = 0f, dy: Float = 0f) = texte(t, r.px(x) + dx, r.py(y) + dy, ancre, c.encre, halo = true, gras = true)
    fun image(i: ImageBitmap) = e.drawImage(i, dstOffset = IntOffset((G * k).roundToInt(), (H0 * k).roundToInt()), dstSize = IntSize(((L - G - D) * k).roundToInt(), ((r.h - B - H0) * k).roundToInt()), filterQuality = FilterQuality.None)
    fun axes() {
        for (v in r.y.gradues) { segment(G, r.py(v), L - D, r.py(v), c.trait.copy(alpha = 0.7f), 0.6f); texte(r.y.texte(v), G - 6, r.py(v) + 4, Ancre.FIN) }
        for (v in r.x.gradues) texte(r.x.texte(v), r.px(v), r.h - B + 15, Ancre.MILIEU)
        segment(G, r.h - B, L - D, r.h - B, c.doux); texte(r.x.titre, L - D, r.h - 4, Ancre.FIN)
    }
}

/** Où le doigt est posé, dans les unités des axes. */
class Lecteur { var doigt by mutableStateOf<Pt?>(null) }

/** Le graphique lui-même. Un toucher lit une valeur ; un glissement horizontal la suit ; un glissement vertical fait défiler la page. */
@Composable
fun Graphe(r: Repere, lecteur: Lecteur? = null, dessus: Trace.() -> Unit = {}, peindre: Trace.() -> Unit) {
    val c = LocalCouleurs.current; val mesure = rememberTextMeasurer(cacheSize = 48)
    if (lecteur?.doigt != null) LaunchedEffect(lecteur.doigt) { delay(6000); lecteur.doigt = null }
    Column(Modifier.fillMaxWidth()) {
        Doux(r.y.titre, Styles.petit, Modifier.padding(bottom = 6.dp))
        Canvas(
            Modifier.fillMaxWidth().aspectRatio(L / r.h).semantics { contentDescription = r.nom }.then(if (lecteur == null) Modifier else Modifier.pointerInput(r) {
                awaitEachGesture {
                    fun lire(o: Offset) { val k = size.width / L; val v = r.valeur(o / k); lecteur.doigt = v.takeIf { it.x in (r.x.min - r.x.etendue * 0.05)..(r.x.max + r.x.etendue * 0.05) && it.y in (r.y.min - r.y.etendue * 0.05)..(r.y.max + r.y.etendue * 0.05) }?.let { Pt(it.x.coerceIn(r.x.min, r.x.max), it.y.coerceIn(r.y.min, r.y.max)) } }
                    val bas = awaitFirstDown(requireUnconsumed = false); lire(bas.position)
                    val suite = awaitHorizontalTouchSlopOrCancellation(bas.id) { ch, _ -> ch.consume(); lire(ch.position) }
                    if (suite != null) drag(suite.id) { it.consume(); lire(it.position) }
                }
            }),
        ) { val t = Trace(this, r, c, mesure, size.width / L); t.axes(); t.peindre(); t.dessus() }
    }
}

@Composable
fun Valeur(t: String) = Texte(t, Styles.fort.copy(lineHeight = 23.sp), modifier = Modifier.heightIn(min = 46.dp).annonce())

class Serie(val nom: String, val pts: List<Pt>)
/** Figure à courbes que l'on lit au doigt : graphique, légende, puis valeur lue ou, sans toucher, `repos`. */
@Composable
fun FigureLue(r: Repere, series: List<Serie>, parX: Boolean, repos: String, legende: List<Pair<String, String>> = emptyList(), peindre: Trace.() -> Unit) {
    val l = remember { Lecteur() }; LaunchedEffect(repos) { l.doigt = null }
    val axe = if (parX) r.x else r.y; val autre = if (parX) r.y else r.x
    fun cle(p: Pt) = if (parX) p.x else p.y
    val lus = l.doigt?.let { d -> series.map { s -> s to s.pts.minBy { abs(cle(it) - cle(d)) } } }; val vrai = lus?.let { cle(it[0].second) }
    Graphe(r, l, { if (vrai != null) { if (parX) filX(vrai) else filY(vrai) } }, peindre)
    if (legende.isNotEmpty()) Legende(legende)
    Valeur(if (lus == null || vrai == null) repos else axe.lu(vrai) + " : " + lus.filter { abs(cle(it.second) - vrai) < axe.etendue / 20 }.joinToString(", ") { (s, p) -> (if (s.nom.isEmpty()) "" else s.nom + " ") + nb(if (parX) p.y else p.x, autre.dl) } + " " + autre.unite)
}

/** Champ de valeurs coloré, peint une fois dans une petite image puis agrandi. */
@Composable
fun FigureChamp(r: Repere, nx: Int, ny: Int, f: (Double, Double) -> Double?, couleur: Couleurs.(Double) -> Color, echelle: List<Double>, unite: String, dire: (Double, Double, Double?) -> String, repos: String, peindre: Trace.() -> Unit = {}) {
    val c = LocalCouleurs.current; val l = remember { Lecteur() }
    val image = remember(c) {
        val b = android.graphics.Bitmap.createBitmap(nx, ny, android.graphics.Bitmap.Config.ARGB_8888)
        for (i in 0 until nx) for (j in 0 until ny) f(r.x.min + (i + 0.5) * r.x.etendue / nx, r.y.max - (j + 0.5) * r.y.etendue / ny)?.let { b.setPixel(i, j, c.couleur(it).toArgb()) }
        b.asImageBitmap()
    }
    Graphe(r, l, { l.doigt?.let { viseur(it) } }) { image(image); peindre() }
    Column {
        Row(Modifier.fillMaxWidth().height(9.dp)) { for (v in echelle) Box(Modifier.weight(1f).height(9.dp).background(c.couleur(v))) }
        Row(Modifier.fillMaxWidth().padding(top = 3.dp), Arrangement.SpaceBetween) { Doux(nb(echelle.first(), 0), Styles.petit); Doux(unite, Styles.petit); Doux(nb(echelle.last(), 0), Styles.petit) }
    }
    Valeur(l.doigt?.let { dire(it.x, it.y, f(it.x, it.y)) } ?: repos)
}
fun Couleurs.divergent(v: Double) = lerp(neutre, if (v < 0) s2 else s1, (abs(v) / 18).coerceAtMost(1.0).toFloat())
fun Couleurs.unique(v: Double) = lerp(h0, h1, ((v - 1) / 12).coerceIn(0.0, 1.0).toFloat())
fun Couleurs.fort(v: Double) = unique(1 + (v - 2) / 20 * 12)

/** Légende : style (« s1 », « s2 », « ref », « brut », avec « rond » pour des points) et texte. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun Legende(l: List<Pair<String, String>>) {
    val c = LocalCouleurs.current
    FlowRow(horizontalArrangement = Arrangement.spacedBy(18.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
        for ((style, t) in l) Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(7.dp)) {
            val teinte = if (style.startsWith("s1")) c.s1 else if (style.startsWith("s2")) c.s2 else c.doux
            Canvas(Modifier.size(if (style.endsWith("rond")) 9.dp else 18.dp, 9.dp)) {
                if (style.endsWith("rond")) drawCircle(teinte)
                else drawLine(teinte, Offset(0f, center.y), Offset(size.width, center.y), (if (style == "brut") 1 else 2).dp.toPx(), pathEffect = if (style == "ref") PathEffect.dashPathEffect(floatArrayOf(5.dp.toPx(), 3.dp.toPx())) else null)
            }
            Doux(t, Styles.petit)
        }
    }
}

/** Réglage à pas fixes. `v` est la valeur, exacte malgré les décimales. */
class Regle(val nom: String, val min: Double, val max: Double, val pas: Double, initial: Double, val dire: (Double) -> String) {
    val dernier = ((max - min) / pas).roundToInt()
    var rang by mutableIntStateOf(((initial - min) / pas).roundToInt())
    val v get() = round((min + rang * pas) * 1e6) / 1e6
}
@Composable
fun regle(nom: String, min: Double, max: Double, pas: Double, v: Double, dire: (Double) -> String): Regle {
    var rang by rememberSaveable { mutableIntStateOf(-1) }
    val r = remember { Regle(nom, min, max, pas, v, dire).also { if (rang >= 0) it.rang = rang } }
    rang = r.rang
    return r
}
@Composable
fun Reglage(r: Regle) {
    Column {
        Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(14.dp)) { Texte(r.nom, Styles.moyen.copy(fontWeight = FontWeight.Medium), modifier = Modifier.weight(1f)); Texte(r.dire(r.v), Styles.moyen.copy(fontWeight = FontWeight.Medium), LocalCouleurs.current.doux) }
        Curseur(r.rang, r.dernier, r.nom, r.dire(r.v)) { r.rang = it }
    }
}

/** Les valeurs de la figure, en tableau replié. */
@Composable
fun Valeurs(tetes: List<String>, lignes: List<List<String>>) {
    var ouvert by rememberSaveable { mutableStateOf(false) }
    Column {
        Box(Modifier.clickable(role = Role.Button) { ouvert = !ouvert }.heightIn(min = 48.dp), Alignment.CenterStart) { Doux(if (ouvert) "Masquer les valeurs" else "Voir les valeurs", Styles.moyen.copy(textDecoration = TextDecoration.Underline)) }
        if (ouvert) Tableau(tetes, lignes, chiffres = true)
    }
}
@Composable
fun Tableau(tetes: List<String>, lignes: List<List<String>>, chiffres: Boolean = false) {
    val c = LocalCouleurs.current
    Column(Modifier.fillMaxWidth()) {
        for ((n, l) in (listOf(tetes) + lignes).withIndex()) {
            Row(Modifier.fillMaxWidth().padding(vertical = if (chiffres) 7.dp else 9.dp), Arrangement.spacedBy(14.dp)) {
                l.forEachIndexed { i, t -> Texte(t, if (n == 0) Styles.moyen.copy(fontWeight = FontWeight.SemiBold) else Styles.corps.copy(lineHeight = 22.sp), modifier = Modifier.weight(1f), align = if (chiffres && i > 0) TextAlign.End else TextAlign.Start) }
            }
            Filet(if (n == 0) c.encre else c.trait)
        }
    }
}
fun pas(l: List<Pt>, k: Int) = l.filterIndexed { i, _ -> i % k == 0 }
fun courbe(a: Double, b: Double, n: Int, f: (Double) -> Double) = suite(a, b, n).map { Pt(it, f(it)) }
