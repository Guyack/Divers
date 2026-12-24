package fr.girouette

import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.atan
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.floor
import kotlin.math.hypot
import kotlin.math.ln
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sqrt
import kotlin.math.tan

// Les calculs derrière les figures et les énoncés. Aucun affichage ici : tout est comparé à la version web dans les tests.

typealias Hasard = () -> Double

data class Pt(val x: Double, val y: Double)

fun rad(d: Double) = d * PI / 180
fun deg(r: Double) = r * 180 / PI
const val GRAVITE = 9.81
private const val RHO = 1.2
private const val KAPPA = 0.4

fun coriolis(lat: Double) = 2 * 7.292e-5 * sin(rad(lat))
/** Vent géostrophique (m/s) pour un gradient en hPa pour 100 km. */
fun geostrophique(hpa: Double, lat: Double) = hpa * 1e-3 / (RHO * coriolis(lat))
fun suite(a: Double, b: Double, n: Int) = List(n) { a + (b - a) * it / (n - 1) }
fun cloche(x: Double, c: Double, l: Double) = exp(-((x - c) / l).pow(2))

/** Suite pseudo-aléatoire reproductible. */
fun hasard(graine: Long): Hasard { var g = graine; return { g = g * 16807 % 2147483647; g / 2147483647.0 } }
fun normale(h: Hasard): Double { val a = h(); return sqrt(-2 * ln(if (a == 0.0) 1e-9 else a)) * cos(2 * PI * h()) }

/** Direction météorologique (d'où vient le vent) et composantes vers l'est et le nord. */
fun versUV(v: Double, dir: Double) = Pt(-v * sin(rad(dir)), -v * cos(rad(dir)))
/** x : vitesse, y : direction. */
fun versDir(u: Double, v: Double) = Pt(hypot(u, v), (deg(atan2(-u, -v)) + 360) % 360)
fun ecartAngle(a: Double, b: Double) = (b - a + 540) % 360 - 180

// --- Couche de surface. `inv` = 1/L (m⁻¹) ---
fun psi(z: Double, inv: Double): Double {
    if (inv >= 0) return -5 * z * inv
    val x = (1 - 16 * z * inv).pow(0.25)
    return 2 * ln((1 + x) / 2) + ln((1 + x * x) / 2) - 2 * atan(x) + PI / 2
}
fun ventMO(z: Double, z0: Double, inv: Double) = (ln(z / z0) - psi(z, inv)) / KAPPA
fun alpha(z0: Double, inv: Double, a: Double = 40.0, b: Double = 120.0) = ln(ventMO(b, z0, inv) / ventMO(a, z0, inv)) / ln(b / a)

/** Rafales simulées : processus corrélé, une valeur par seconde. */
fun serieVent(n: Int = 600, u: Double = 9.0, sigma: Double = 1.7, ti: Double = 8.0, graine: Long = 77): List<Double> {
    val h = hasard(graine); val r = exp(-1 / ti); var e = 0.0
    return List(n) { e = r * e + sqrt(1 - r * r) * normale(h); u + sigma * e }
}
fun glissante(s: List<Double>, k: Int): List<Double> = s.windowed(k) { it.sum() / k }

// --- Spectre d'un lidar hétérodyne : fréquence intermédiaire 80 MHz, vitesse positive en éloignement ---
const val MHZ = 2 / 1.55
class Spectre(val f: List<Double>, val y: List<Double>, val estime: Double)
fun spectre(v: Double, cnr: Double, graine: Long = 5): Spectre {
    val h = hasard(graine); val f = suite(40.0, 120.0, 321); val c = 80 - MHZ * v; val l = 1.7
    val haut = 10.0.pow(cnr / 10) * 100 / (l * sqrt(2 * PI))
    val y = f.map { x -> (1 + haut * exp(-0.5 * ((x - c) / l).pow(2))) * (1 + 0.014 * normale(h)) }
    val lisse = y.indices.map { i -> y.subList(max(0, i - 5), min(y.size, i + 6)).average() }
    return Spectre(f, y, (80 - f[lisse.indexOf(lisse.max())]) / MHZ)
}

/** Profil vu à travers un volume de longueur `long` (pondération triangulaire), visée à l'élévation `elev`. */
fun vuParPorte(long: Double, elev: Double = 75.0, profil: (Double) -> Double): (Double) -> Double {
    val demi = long * sin(rad(elev))
    return { z -> var s = 0.0; var p = 0.0; for (i in -20..20) { val w = 1 - abs(i) / 21.0; s += w * profil(z + i / 20.0 * demi); p += w }; s / p }
}
fun jetEtroit(z: Double) = 6 + 0.006 * z + 9 * cloche(z, 220.0, 55.0)

/** Balayage conique : `gradW` = ∂w/∂x (s⁻¹), `h` = hauteur. Renvoie (azimut, vitesse radiale). */
fun balayer(v: Double, dir: Double, w: Double = 0.0, elev: Double = 75.0, bruit: Double = 0.0, gradW: Double = 0.0, h: Double = 100.0, n: Int = 24, secteur: Double = 360.0, graine: Long = 11): List<Pt> {
    val (u, vn) = versUV(v, dir); val al = hasard(graine); val e = rad(elev); val pts = mutableListOf<Pt>()
    for (i in 0 until n) {
        val az = 360.0 * i / n; val t = rad(az); val x = h * sin(t) / tan(e); val b = normale(al)
        if (az < secteur) pts += Pt(az, u * sin(t) * cos(e) + vn * cos(t) * cos(e) + (w + gradW * x) * sin(e) + bruit * b)
    }
    return pts
}
class Ajustement(val u: Double, val v: Double, val w: Double, val elev: Double, pts: List<Pt>) {
    val vit = versDir(u, v).x
    val dir = versDir(u, v).y
    fun radiale(az: Double) = u * sin(rad(az)) * cos(rad(elev)) + v * cos(rad(az)) * cos(rad(elev)) + w * sin(rad(elev))
    val residu = sqrt(pts.sumOf { (it.y - radiale(it.x)).pow(2) } / pts.size)
}
/** Moindres carrés sur les trois composantes du vent, par élimination de Gauss avec pivot. */
fun ajuster(pts: List<Pt>, elev: Double): Ajustement {
    val e = rad(elev); val a = pts.map { doubleArrayOf(sin(rad(it.x)) * cos(e), cos(rad(it.x)) * cos(e), sin(e)) }
    val m = Array(3) { i -> DoubleArray(4) { j -> if (j < 3) a.sumOf { it[i] * it[j] } else a.indices.sumOf { k -> a[k][i] * pts[k].y } } }
    for (i in 0..2) {
        val p = (i..2).maxByOrNull { abs(m[it][i]) }!!
        val t = m[i]; m[i] = m[p]; m[p] = t
        for (k in 0..2) if (k != i) { val c = m[k][i] / m[i][i]; for (j in i..3) m[k][j] -= c * m[i][j] }
    }
    return Ajustement(m[0][3] / m[0][0], m[1][3] / m[1][1], m[2][3] / m[2][2], elev, pts)
}

/** Oscillation d'inertie autour de l'équilibre (10, 0) ; départ (7, 3), heures après le découplage. */
fun inertie(heures: Double, lat: Double = 48.0): Pt {
    val a = -coriolis(lat) * heures * 3600; val dx = -3.0; val dy = 3.0
    return Pt(10 + dx * cos(a) - dy * sin(a), dx * sin(a) + dy * cos(a))
}

class Thermique(val haut: Pt, val v2: Double, val d2: Double, val rotation: Double, val advection: Double)
/** Vent thermique entre deux niveaux. `contraste` en K pour 100 km, `cap` : azimut vers lequel il fait plus chaud. */
fun thermique(bas: Pt, contraste: Double, cap: Double, dz: Double = 1000.0, lat: Double = 48.0, temp: Double = 280.0): Thermique {
    val k = GRAVITE * dz / (coriolis(lat) * temp); val g = contraste * 1e-5
    val haut = Pt(bas.x - k * g * cos(rad(cap)), bas.y + k * g * sin(rad(cap)))
    val (v1, d1) = versDir(bas.x, bas.y); val (v2, d2) = versDir(haut.x, haut.y); val rotation = ecartAngle(d1, d2)
    return Thermique(haut, v2, d2, rotation, v1 * v2 * sin(rad(rotation)) * 3600 / k)
}

/** Vitesse radiale simulée dans une coupe vers une montagne ; x en km depuis le lidar, z en m. null sous le relief. */
fun relief(x: Double) = 1500 * cloche(x, 6.6, 1.5)
fun coupe(x: Double, z: Double): Double? {
    val sol = relief(x); if (z < sol) return null
    val saut = 1 / (1 + exp((x - 3.7) / 0.22)); val axe = sol + 230 * (1 - saut) + saut * (620 + 330 * cloche(x, 2.4, 1.0))
    val u = -(7 + 13 * cloche(z, axe, 330.0)) * min(1.0, 0.45 + (z - sol) / 400) + 17 * cloche(x, 2.5, 0.75) * cloche(z, 130.0, 280.0)
    return u * cos(atan2(z, x * 1000))
}

/** Repliement dans la bande ± vmax. */
fun replier(v: Double, vmax: Double) = ((v + vmax) % (2 * vmax) + 2 * vmax) % (2 * vmax) - vmax
fun bande(mhz: Double, lambda: Double = 1.55) = lambda * mhz / 4
class Analyse(val valeur: Double, val sigma: Double, val poids: Double)
/** Analyse à une variable : ébauche et observation pondérées par leurs variances d'erreur. */
fun analyser(xb: Double, sb: Double, y: Double, so: Double): Analyse { val k = sb * sb / (sb * sb + so * so); return Analyse(xb + k * (y - xb), sqrt((1 - k) * sb * sb), k) }
class Regression(val pente: Double, val r2: Double, val biais: Double)
fun regression(pts: List<Pt>): Regression {
    val mx = pts.sumOf { it.x } / pts.size; val my = pts.sumOf { it.y } / pts.size
    var xx = 0.0; var yy = 0.0; var xy = 0.0
    for ((x, y) in pts) { xx += (x - mx).pow(2); yy += (y - my).pow(2); xy += (x - mx) * (y - my) }
    return Regression(xy / xx, xy * xy / (xx * yy), 100 * (my / mx - 1))
}
/** Front de rafales : t en minutes (0 au passage), z en m. */
fun frontRafales(t: Double, z: Double): Double {
    val tete = if (t < 0) 0.0 else 1500 * cloche(t, 5.0, 6.0) + 750 * (1 - exp(-t / 6)); val dans = if (t < 0) 0.0 else 1 / (1 + exp((z - tete) / 70))
    val vent = 5 + 1.5 * ln(1 + z / 60) / 2
    return vent * (1 - dans) + dans * (7 + 14 * exp(-t / 14) * (0.55 + 0.45 * cloche(z, 260.0, 330.0)) * min(1.0, 0.5 + z / 160))
}

// --- Cycle diurne schématique ; heure de 12 à 36, z en m ---
fun convective(t: Double): Double? = when {
    t < 18.5 -> 700 + 900 * min(1.0, (t - 11) / 4)
    t > 31 -> 120 + 1300 * min(1.0, ((t - 31) / 5).pow(1.4))
    else -> null
}
fun stable(t: Double): Double? = if (t > 18.5 && t < 34) 60 + 190 * min(1.0, sqrt((t - 18.5) / 10)) else null
fun cycle(t: Double, z: Double): Double {
    val c = convective(t) ?: 1600.0; val nuit = min(1.0, max(0.0, (t - 18.5) / 3)) * min(1.0, max(0.0, (33.5 - t) / 2.5))
    val jour = if (z < c) 6.5 * min(1.0, 0.62 + 0.09 * ln(1 + z / 20)) else 6.5 + min(3.0, (z - c) / 150)
    val st = stable(t) ?: 60.0; val force = max(0.0, sin(rad((t - 18.5) / 12.1 * 180)))
    val noir = 9 * (1 - exp(-z / (st * 0.55))) + 5 * force * cloche(z, st * 1.15, 200.0) - if (z > 1650) 0.0 else 0.6
    return jour * (1 - nuit) + noir * nuit
}

/** Épisode de vent sur 24 h, prévision lisse, erreur quadratique d'une prévision. */
fun episode(t: Double) = 6 + 9 * cloche(t, 13.0, 2.2)
fun lissee(t: Double) = 6.6 + 2.6 * cloche(t, 13.0, 6.0)
fun erreur(prevu: (Double) -> Double): Double { val h = suite(0.0, 24.0, 145); return sqrt(h.sumOf { (prevu(it) - episode(it)).pow(2) } / h.size) }

/** « Bruit » déterministe pour le dessin de la mer. */
fun bruit(a: Double, b: Double): Double { val s = sin(a * 127.1 + b * 311.7) * 43758.5453; return s - floor(s) }
