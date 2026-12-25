package fr.girouette.ui

import android.graphics.Bitmap
import android.graphics.Paint
import android.provider.Settings
import androidx.compose.animation.core.withInfiniteAnimationFrameNanos
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.IntSize
import fr.girouette.Carte
import fr.girouette.bruit
import fr.girouette.creerCarte
import fr.girouette.hasard
import fr.girouette.rad
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlin.math.PI
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.math.sqrt
import kotlin.random.Random

/** Vrai si la personne a coupé les animations dans les réglages d'Android. */
@Composable
fun calme(): Boolean { val r = LocalContext.current.contentResolver; return remember { Settings.Global.getFloat(r, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f } }

/** Appelle `image(dt)` trente fois par seconde environ (la batterie y gagne), dt en secondes, tant que l'écran est visible. */
@Composable
fun Animation(vararg cles: Any?, image: (Float) -> Unit) {
    if (calme()) return
    LaunchedEffect(*cles) { var avant = 0L; while (true) withInfiniteAnimationFrameNanos { ns -> val dt = (ns - avant) / 1e9f; if (avant == 0L) avant = ns else if (dt > 0.03f) { avant = ns; image(min(0.05f, dt)) } } }
}

private class Grain(var x: Double, var y: Double, var age: Float)
/** Champ de vent inventé, un par jour : isobares discrètes et filets d'air qui suivent le vrai calcul. */
private class Vents(val numero: Long, val l: Int, val h: Int, val densite: Float) {
    private val carte: Carte; private val lignes: FloatArray
    private val cote = max(l, h) * 1.02f; private val ox = (l - cote) / 2; private val oy = (h - cote) / 2
    private val grains: List<Grain>; private val image: Bitmap = Bitmap.createBitmap(l, h, Bitmap.Config.ARGB_8888); private val c = android.graphics.Canvas(image)
    val dessin = image.asImageBitmap()
    private val pinceau = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeCap = Paint.Cap.ROUND }
    private val segments = Array(3) { FloatArray(0) }; private val nombre = IntArray(3)

    init {
        val g = hasard(numero * 7919 + 11); g(); g(); carte = creerCarte(g)
        lignes = (984..1040 step 4).flatMap { carte.isobare(it.toDouble(), 72) }.flatMap { s -> listOf(ox + s[0] * cote, oy + s[1] * cote, ox + s[2] * cote, oy + s[3] * cote) }.toFloatArray()
        val dp = cote / densite; grains = List(min(700f, dp * dp / 420).toInt()) { naitre(Random.nextFloat() * 3) }
        for (i in 0..2) segments[i] = FloatArray(grains.size * 4)
        voile(1f); repeat(45) { pas(0.04f) } // l'image est déjà tracée au premier regard
    }
    private fun naitre(age: Float) = Grain(Random.nextDouble(), Random.nextDouble(), age)
    private fun voile(a: Float) {
        c.drawColor(MER.copy(alpha = a).toArgb())
        pinceau.color = Color(0xFF8FB3A8).copy(alpha = if (a < 1) 0.06f else 0.3f).toArgb(); pinceau.strokeWidth = 0.8f * densite; c.drawLines(lignes, pinceau)
    }
    private fun pas(dt: Float) {
        nombre.fill(0)
        for (g in grains) {
            // Même direction que carte.vent, sans trigonométrie : le gradient, retourné puis tourné d'un angle fixe.
            val p = carte.gradient(g.x, g.y); val f = hypot(p.x, p.y); val v = min(0.2, 0.012 + f * 0.0013) * dt / max(f, 1e-9); val x = g.x + (-p.x * COS + p.y * SIN) * v; val y = g.y + (-p.x * SIN - p.y * COS) * v
            val i = if (f > 75) 2 else if (f > 35) 1 else 0; val s = segments[i]; val n = nombre[i]
            s[n] = ox + (g.x * cote).toFloat(); s[n + 1] = oy + (g.y * cote).toFloat(); s[n + 2] = ox + (x * cote).toFloat(); s[n + 3] = oy + (y * cote).toFloat(); nombre[i] = n + 4
            g.x = x; g.y = y; g.age += dt
            if (g.age > 4 || x < 0 || x > 1 || y < 0 || y > 1) { g.x = Random.nextDouble(); g.y = Random.nextDouble(); g.age = 0f }
        }
        for (i in 0..2) { pinceau.color = TEINTES[i]; pinceau.strokeWidth = EPAISSEURS[i] * densite; c.drawLines(segments[i], 0, nombre[i], pinceau) }
    }
    fun avancer(dt: Float) { if (dt > 0) { voile(0.07f); pas(dt) } }
    private companion object {
        val COS = cos(PI / 2 - rad(25.0)); val SIN = sin(PI / 2 - rad(25.0))
        val TEINTES = intArrayOf(0xFF5F8F86.toInt(), 0xFFA9CCC0.toInt(), 0xFFF3F8F4.toInt()); val EPAISSEURS = floatArrayOf(0.9f, 1.1f, 1.4f)
    }
}
/** Les deux dernières scènes, celles de l'entrée et de Girouette : y revenir les retrouve telles qu'elles étaient. */
private val garde = ArrayDeque<Vents>()
@Composable
fun SceneVents(numero: Long, modifier: Modifier = Modifier) {
    var taille by remember { mutableStateOf(IntSize.Zero) }; var vents by remember { mutableStateOf<Vents?>(null) }; var image by remember { mutableIntStateOf(0) }; val densite = LocalDensity.current.density
    // Le premier tracé demande des milliers de calculs : il se fait hors du fil d'affichage, pour que l'app s'ouvre sans attendre.
    LaunchedEffect(numero, taille) { if (taille.width > 0 && taille.height > 0) vents = garde.firstOrNull { it.numero == numero && it.l == taille.width && it.h == taille.height } ?: withContext(Dispatchers.Default) { Vents(numero, taille.width, taille.height, densite) }.also { garde += it; if (garde.size > 2) garde.removeFirst() } }
    if (vents != null) Animation(vents) { dt -> vents?.avancer(dt); image++ }
    Canvas(modifier.onSizeChanged { taille = it }) {
        image // relu à chaque image
        vents?.let { drawImage(it.dessin) }
    }
}

private val ECUME = floatArrayOf(0f, 0f, 0f, 0.03f, 0.09f, 0.16f, 0.27f, 0.36f, 0.46f, 0.56f, 0.72f, 0.84f, 1f)
private class Onde(val k: Double, biais: Double, val poids: Double, val phase: Double) { val c = cos(biais); val s = sin(biais); val racine = sqrt(k) }
private val ONDES = listOf(Onde(1.0, 0.12, 0.55, 0.0), Onde(0.63, -0.34, 0.24, 1.7), Onde(0.37, 0.5, 0.14, 4.1), Onde(0.19, -0.7, 0.07, 2.2))

/** Mer gravée au trait. Vagues et chalutier de 20 m sont à la même échelle, rangée par rangée. `vagues` en mètres. */
@Composable
fun SceneMer(force: Int, vagues: Double, modifier: Modifier = Modifier) {
    var t by remember { mutableFloatStateOf(3f) }
    Animation(force) { t += it }
    Canvas(modifier.fillMaxSize().semantics { contentDescription = "La mer au large, avec un chalutier de vingt mètres qui donne l’échelle des vagues." }) { clipRect { mer(force, vagues, t.toDouble()) } }
}
private fun DrawScope.mer(b: Int, hauteur: Double, t: Double) {
    val d = density; val l = size.width / d; val h = size.height / d; val rangs = 52
    withTransform({ scale(d, d, Offset.Zero) }) {
        val lambda = 5 + hauteur * 5.5; val horizon = h * 0.3f; val vitesse = 1.25 * sqrt(lambda)
        drawRect(MER, size = Size(l, h))
        // Ciel : de fines hachures, plus denses et plus inclinées avec le vent
        val ciel = Color(0xFF8FB3A8).copy(alpha = 0.16f + b * 0.025f)
        for (i in 0 until 10 + b * 9) {
            val n = i.toDouble(); val y = (bruit(n, 1.0) * horizon * 0.94).toFloat(); val w = ((30 + bruit(n, 2.0) * 120) * (0.6 + b * 0.08)).toFloat(); val x = ((bruit(n, 3.0) * (l + 300) + t * (3 + b * 13)) % (l + 300) - 150).toFloat()
            drawLine(ciel, Offset(x, y), Offset(x + w, y + if (b > 7) w * 0.07f else 0f), 0.7f)
        }
        // Environ −0,85 à 1,15, soit la hauteur de creux à crête une fois multipliée par hauteur / 2
        fun houle(x: Double, z: Double): Double { var s = 0.0; for (o in ONDES) { val p = 2 * PI * (x * o.c + z * o.s - t * vitesse * o.racine) / (lambda * o.k) + o.phase; s += o.poids * (2 * ((sin(p) + 1) / 2).pow(1.7) - 0.85) }; return s }
        val aire = Path(); val crete = Path(); val ecume = Path()
        for (r in 1..rangs) {
            val u = r.toFloat() / rangs; val y0 = horizon + (h * 1.04f - horizon) * u.pow(1.5f); val m = h * 0.034f * u.pow(1.5f); val z = 46.0 / u; val pas = max(4f, 3 + 4 * u)
            aire.rewind(); crete.rewind(); ecume.rewind(); aire.moveTo(-pas, h)
            var x = -pas; var px = 0f; var py = 0f; var premier = true
            while (x <= l + pas) {
                val metres = (x - l / 2.0) / max(0.35f, m); val v = houle(metres, z); val y = (y0 - v * hauteur / 2 * m).toFloat()
                aire.lineTo(x, y); if (premier) crete.moveTo(x, y) else crete.lineTo(x, y)
                if (!premier && ECUME[b] > 0) { // écume : sur les crêtes d'abord, puis en traînées partout
                    val a = bruit(floor((metres - t * vitesse) / (1.5 + hauteur * 0.9)), r.toDouble())
                    if ((v > 0.75 - ECUME[b] * 0.6 && a < ECUME[b] * 1.5) || (b >= 7 && a < (b - 6) * 0.075)) { ecume.moveTo(px, py); ecume.lineTo(x, y) }
                }
                px = x; py = y; premier = false; x += pas
            }
            aire.lineTo(x, h); aire.close(); drawPath(aire, MER)
            val trait = Color(0xFFA9CCC0).copy(alpha = 0.25f + u * 0.5f); val e = 0.6f + u * 0.7f
            if (b == 0) for (i in 0..4) { val a = (bruit(r.toDouble(), i.toDouble()) * l).toFloat(); val w = ((12 + bruit(i.toDouble(), r.toDouble()) * 70) * (0.4 + u)).toFloat(); drawLine(trait, Offset(a, y0), Offset(a + w, y0), e) }
            else drawPath(crete, trait, style = Stroke(e))
            if (ECUME[b] > 0) drawPath(ecume, Color.White.copy(alpha = 0.55f + u * 0.45f), style = Stroke((0.8f + b * 0.16f) * (0.6f + u)))
            if (r == rangs / 2) {
                val bx = l * 0.62f; val metres = (bx - l / 2.0) / max(0.35f, m); val a = houle(metres - 8, z) * hauteur / 2; val c = houle(metres + 8, z) * hauteur / 2
                withTransform({ translate(bx, (y0 - (a + c) / 2 * m).toFloat()); rotate(Math.toDegrees((-atan2(c - a, 16.0)).coerceIn(-0.42, 0.42)).toFloat(), Offset.Zero); scale(m, -m, Offset.Zero) }) { chalutier(1.2f / m) }
            }
        }
        if (b >= 8) { // embruns arrachés
            val embruns = Color(0xFFF3F8F4).copy(alpha = 0.2f + (b - 8) * 0.1f)
            for (i in 0 until (b - 7) * 45) { val n = i.toDouble(); val x = ((bruit(n, 7.0) * (l + 200) + t * (260 + bruit(n, 8.0) * 200)) % (l + 200) - 100).toFloat(); val y = (horizon * 0.8 + bruit(n, 9.0) * (h - horizon * 0.8)).toFloat(); val w = (14 + bruit(n, 5.0) * 40).toFloat(); drawLine(embruns, Offset(x, y), Offset(x + w, y + w * 0.06f), 0.8f) }
        }
        if (b >= 10) drawRect(Brush.verticalGradient(0f to Color(0x008FB3A8), 0.45f to Color(0xFFA9CCC0).copy(alpha = (b - 9) * 0.13f), 1f to Color(0x008FB3A8), startY = 0f, endY = h * 0.75f), size = Size(l, h))
    }
}
/** Chalutier de 20 m, en mètres : coque à l'étrave relevée, passerelle à l'avant, portique de pêche à l'arrière. */
private fun DrawScope.chalutier(epaisseur: Float) {
    val s = Stroke(epaisseur, join = StrokeJoin.Round, cap = StrokeCap.Round)
    fun forme(p: Path) { drawPath(p, MER); drawPath(p, Color.White, style = s) }
    fun trace(vararg l: Float) = Path().apply { moveTo(l[0], l[1]); for (i in 2 until l.size step 2) lineTo(l[i], l[i + 1]) }
    forme(Path().apply { moveTo(-10f, 2.4f); lineTo(-9.6f, -2f); lineTo(7f, -2f); quadraticTo(9.4f, 0.6f, 10.6f, 4.4f); quadraticTo(6.5f, 2.7f, 1f, 2.4f); close() })
    drawPath(Path().apply { moveTo(-9.8f, 1.2f); quadraticTo(3f, 1f, 9.6f, 2.7f) }, Color.White, style = s)
    forme(trace(0.5f, 2.4f, 0.5f, 5f, 6f, 5f, 6.6f, 3f).apply { close() }); forme(trace(1.6f, 5f, 1.6f, 7.6f, 5f, 7.6f, 5.6f, 5f).apply { close() })
    for (u in floatArrayOf(2.2f, 3.3f, 4.4f)) drawRect(Color.White, Offset(u, 6f), Size(0.65f, 0.9f))
    for (p in listOf(trace(2.6f, 7.6f, 2.6f, 12f), trace(1.7f, 10.4f, 3.5f, 10.4f), trace(-8.6f, 2.3f, -7.8f, 7.4f, -6.2f, 7.4f, -5.4f, 2.3f), trace(-7f, 7.4f, -2.6f, 4.4f))) drawPath(p, Color.White, style = s)
}

/** Après la réponse, des filets d'air suivent le vrai vent sur la carte. */
@Composable
fun Souffle(carte: Carte, modifier: Modifier = Modifier) {
    class Filet(var x: Double, var y: Double, var age: Float) { val trace = ArrayDeque<Offset>() }
    val couleur = if (LocalCouleurs.current.nuit) Color(0xFFF3F8F4) else Color(0xFF12383A)
    fun avancer(f: Filet, dt: Float) {
        f.age += dt
        if (f.age > 2.4f || f.x !in 0.0..1.0 || f.y !in 0.0..1.0) { f.x = Random.nextDouble(); f.y = Random.nextDouble(); f.age = 0f; f.trace.clear() }
        val a = carte.vent(f.x, f.y); val v = min(0.32, carte.force(f.x, f.y) * 0.0028) * dt
        f.x += cos(a) * v; f.y += sin(a) * v; f.trace.addLast(Offset(f.x.toFloat(), f.y.toFloat())); if (f.trace.size > 16) f.trace.removeFirst()
    }
    val filets = remember(carte) { List(70) { Filet(Random.nextDouble(), Random.nextDouble(), Random.nextFloat() * 2) }.also { l -> repeat(16) { l.forEach { avancer(it, 0.03f) } } } }
    var image by remember { mutableIntStateOf(0) }
    Animation(carte) { dt -> if (dt > 0) filets.forEach { avancer(it, dt) }; image++ }
    Canvas(modifier) {
        image
        for (f in filets) {
            val a = min(1f, min(f.age * 2, (2.4f - f.age) * 2)) * 0.9f; if (a <= 0 || f.trace.size < 2) continue
            val p = Path(); f.trace.forEachIndexed { i, o -> if (i == 0) p.moveTo(o.x * size.width, o.y * size.height) else p.lineTo(o.x * size.width, o.y * size.height) }
            drawPath(p, couleur.copy(alpha = a), style = Stroke(1.3f * density, cap = StrokeCap.Round))
        }
    }
}
