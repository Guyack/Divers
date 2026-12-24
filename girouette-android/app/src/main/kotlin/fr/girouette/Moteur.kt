package fr.girouette

import kotlinx.serialization.Serializable
import java.text.Normalizer
import java.time.LocalDate
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.floor
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.sin
import kotlin.random.Random

// Règles sans interface : mémoire de révision, choix des fiches, questions, carte météo.

/** Jours avant de revoir une fiche, selon son niveau. */
val ECARTS = listOf(0, 1, 3, 7, 16, 35)
const val ACQUIS = 3

@Serializable data class Memoire(val n: Int = 0, val du: Long = 0, val maj: Long = 0)

/** Numéro du jour local : change à minuit, là où se trouve le téléphone. */
fun jour(d: LocalDate = LocalDate.now()): Long = d.toEpochDay()

val alea: Hasard = { Random.nextDouble() }

fun <T> melanger(liste: List<T>, h: Hasard = alea): List<T> {
    val l = liste.toMutableList()
    for (i in l.lastIndex downTo 1) { val j = floor(h() * (i + 1)).toInt(); val t = l[i]; l[i] = l[j]; l[j] = t }
    return l
}

/** Note une réponse. Une fiche ne monte que si elle était à revoir : rejouer dans la journée ne gonfle rien. */
fun noter(m: Memoire?, juste: Boolean, auj: Long, maj: Long = System.currentTimeMillis()): Memoire {
    if (!juste) return Memoire(max(0, (m?.n ?: 0) - 2), auj, maj)
    if (m != null && m.du > auj) return m
    val n = min(ECARTS.lastIndex, (m?.n ?: 0) + 1)
    return Memoire(n, auj + ECARTS[n], maj)
}

/** Fiches à revoir d'abord, puis nouvelles, puis le reste ; mélangées dans chaque groupe. */
fun choisir(fiches: List<Fiche>, mem: Map<String, Memoire>, auj: Long, nombre: Int, h: Hasard = alea): List<Fiche> =
    melanger(fiches, h).sortedBy { f -> val m = mem[f.id]; if (m == null) 1 else if (m.du <= auj) 0 else 2 }.take(nombre)

fun annee(f: Fiche): String { val a = f.an!!; val d = if (a < 0) "${-a} av.\u00a0J.-C." else "$a"; return if (f.env) "vers $d" else d }
fun reponse(f: Fiche) = if (f.an != null) annee(f) else f.t

class QuestionFiche(val f: Fiche, val bonne: String, val choix: List<String>)

/** Question à quatre choix (trois si la fiche impose ses erreurs), ou null s'il n'y a pas assez de fiches voisines. */
fun question(f: Fiche, toutes: List<Fiche>, h: Hasard = alea): QuestionFiche? {
    val bonne = reponse(f)
    var faux = f.faux
    if (faux == null) {
        var proches = melanger(toutes.filter { g -> g.th == f.th && g.faux == null && g.id != f.id && (g.an != null) == (f.an != null) && (g.force != null) == (f.force != null) && (g.ex != null) == (f.ex != null) }, h)
        fun verbe(g: Fiche) = g.t.startsWith("to ")
        // Les erreurs proposées viennent d'abord de la même thématique : elles sont plus proches, donc plus utiles.
        proches = proches.sortedBy { it.tq != f.tq }
        // Anglais : un verbe parmi des verbes, sinon la forme trahit la réponse.
        if (f.ex != null) proches = proches.sortedBy { verbe(it) != verbe(f) }
        // Dates : ni trop voisines, ni évidentes. Beaufort : au moins deux forces d'écart.
        if (f.an != null) proches = proches.sortedBy { ecartDate(it.an!!, f.an) }
        if (f.force != null) proches = proches.filter { abs(it.force!! - f.force) > 1 }
        val pris = mutableListOf<Fiche>(); val max = if (f.an != null) 6 else 3
        for (g in proches) {
            val r = reponse(g)
            if (r != bonne && pris.none { reponse(it) == r } && (g.force == null || pris.all { abs(it.force!! - g.force) > 1 })) pris += g
            if (pris.size == max) break
        }
        faux = pris.map(::reponse)
        if (f.an != null) faux = melanger(faux, h).take(3)
    }
    return if (faux.isEmpty()) null else QuestionFiche(f, bonne, melanger(listOf(bonne) + faux, h))
}
// Un écart de 15 ans vers l'an 1900 compte autant qu'un écart de 400 ans dans l'Antiquité.
private fun ecartDate(a: Int, b: Int): Double { val e = abs(a - b).toDouble(); val pas = max(15.0, (2030 - b) * 0.08); return if (e < pas) 1e6 - e else e }

/** Fiches d'un même genre, aux réponses et aux définitions toutes différentes. */
fun paires(fiches: List<Fiche>, mem: Map<String, Memoire>, auj: Long, nombre: Int = 5, h: Hasard = alea): List<Fiche> {
    // Une seule thématique à la fois, pour que les définitions se ressemblent ; les fiches personnelles non classées s'ajoutent à toutes celles de leur cours.
    val (classees, autres) = fiches.filter { it.faux == null && it.force == null }.partition { it.tq.isNotEmpty() }
    val groupes = classees.groupBy { it.tq to (it.an != null) }.values.map { l -> l + autres.filter { it.th == l[0].th && (it.an != null) == (l[0].an != null) } } + autres.groupBy { it.th to (it.an != null) }.values
    val assez = groupes.filter { it.size >= nombre }.ifEmpty { groupes.filter { it.size >= 4 } }
    if (assez.isEmpty()) return emptyList()
    val g = assez[floor(h() * assez.size).toInt()]; val pris = mutableListOf<Fiche>()
    for (f in choisir(g, mem, auj, g.size, h)) {
        if (pris.any { reponse(it) == reponse(f) || it.s == f.s }) continue
        pris += f; if (pris.size == nombre) break
    }
    return pris
}

/** Huit événements à situer, espacés de plus de 12 ans ; l'écart se réduit si le sujet couvre une période courte. */
fun evenements(fiches: List<Fiche>, mem: Map<String, Memoire>, auj: Long, h: Hasard = alea): List<Fiche> {
    val l = choisir(fiches.filter { it.an != null }, mem, auj, 999, h); var pris = emptyList<Fiche>()
    for (ecart in listOf(12, 6, 3, 1, 0)) {
        pris = l.fold(emptyList()) { r, f -> if (r.size < 8 && r.all { abs(it.an!! - f.an!!) > ecart }) r + f else r }
        if (pris.size == 8) break
    }
    return pris
}

/** Le mot à trouver : la forme exacte dans la phrase, sinon la réponse elle-même. */
data class Trou(val avant: String, val mot: String, val apres: String)
private val ACCOLADES = Regex("^(.*)\\{(.+)\\}(.*)$")
fun mot(f: Fiche): Trou = f.ex?.let { ACCOLADES.find(it) }?.destructured?.let { (a, m, b) -> Trou(a, m, b) } ?: Trou("", f.t, "")

fun sansAccent(t: String): String = Normalizer.normalize(t.lowercase(), Normalizer.Form.NFD).replace(Regex("\\p{M}"), "")
/** Compare une saisie : casse, accents, apostrophes et espaces ne comptent pas. */
fun saisie(t: String) = sansAccent(t).replace(Regex("[’‘`]"), "'").replace(Regex("[\\s-]+"), " ").trim()
fun composable(f: Fiche) = f.th == "anglais" && f.an == null

// --- Carte météo : une dépression et un anticyclone, x vers l'est, y vers le sud (comme l'écran) ---
class Centre(val x: Double, val y: Double, val a: Double, val r: Double)
class Carte(val bas: Centre, val haut: Centre, val sud: Boolean) {
    fun pression(x: Double, y: Double): Double = 1013 + bosse(bas, x, y) + bosse(haut, x, y)
    private fun bosse(s: Centre, x: Double, y: Double) = s.a * exp(-((x - s.x) * (x - s.x) + (y - s.y) * (y - s.y)) / (2 * s.r * s.r))
    fun gradient(x: Double, y: Double): Pt {
        // Dérivée exacte de la pression : bien moins coûteuse qu'une différence finie, l'accueil l'évalue des milliers de fois par image.
        val b = bosse(bas, x, y) / (bas.r * bas.r); val h = bosse(haut, x, y) / (haut.r * haut.r)
        return Pt(-(x - bas.x) * b - (x - haut.x) * h, -(y - bas.y) * b - (y - haut.y) * h)
    }
    /** Direction vers laquelle souffle le vent (radians, sens écran), dévié de 25° vers les basses pressions. */
    fun vent(x: Double, y: Double): Double { val g = gradient(x, y); return atan2(-g.y, -g.x) + (if (sud) -1 else 1) * (PI / 2 - rad(25.0)) }
    fun force(x: Double, y: Double): Double { val g = gradient(x, y); return hypot(g.x, g.y) }

    private var pressions: Array<DoubleArray>? = null
    /** Pressions sur une grille, calculées une fois pour toutes les isobares. */
    private fun grille(n: Int) = pressions?.takeIf { it.size == n + 1 } ?: Array(n + 1) { j -> DoubleArray(n + 1) { i -> pression(i.toDouble() / n, j.toDouble() / n) } }.also { pressions = it }
    /** Segments d'isobare au niveau `p` (marching squares) dans un carré unité : x1, y1, x2, y2. */
    fun isobare(p: Double, n: Int = 56): List<FloatArray> {
        val v = grille(n); val seg = mutableListOf<FloatArray>()
        for (j in 0 until n) for (i in 0 until n) {
            val a = v[j][i] - p; val b = v[j][i + 1] - p; val d = v[j + 1][i + 1] - p; val e = v[j + 1][i] - p
            if ((a > 0) == (b > 0) && (b > 0) == (d > 0) && (d > 0) == (e > 0)) continue
            val pts = mutableListOf<Pt>()
            if ((a > 0) != (b > 0)) pts += Pt(i + a / (a - b), j.toDouble())
            if ((b > 0) != (d > 0)) pts += Pt(i + 1.0, j + b / (b - d))
            if ((e > 0) != (d > 0)) pts += Pt(i + e / (e - d), j + 1.0)
            if ((a > 0) != (e > 0)) pts += Pt(i.toDouble(), j + a / (a - e))
            for (k in 0 until pts.size - 1 step 2) seg += floatArrayOf((pts[k].x / n).toFloat(), (pts[k].y / n).toFloat(), (pts[k + 1].x / n).toFloat(), (pts[k + 1].y / n).toFloat())
        }
        return seg
    }
}
fun creerCarte(h: Hasard = alea, sud: Boolean = false): Carte {
    val gauche = h() < 0.5; val e = { (h() - 0.5) * 0.12 }
    val bas = Centre((if (gauche) 0.28 else 0.72) + e(), 0.4 + e() * 2, -26.0, 0.2 + h() * 0.05)
    val haut = Centre((if (gauche) 0.74 else 0.26) + e(), 0.6 + e() * 2, 20.0, 0.24 + h() * 0.06)
    return Carte(bas, haut, sud)
}
/** Point où la réponse ne dépend que d'un centre, à bonne distance. */
fun pointAutour(c: Carte, basse: Boolean, h: Hasard = alea): Triple<Double, Double, Double> {
    val s = if (basse) c.bas else c.haut; var mieux: Triple<Double, Double, Double>? = null
    for (i in 0 until 150) {
        val a = h() * 2 * PI; val d = s.r * (0.95 + h() * 0.4); val x = s.x + d * cos(a); val y = s.y + d * sin(a)
        if (x < 0.2 || x > 0.8 || y < 0.2 || y > 0.8) continue // place pour les flèches
        val g = c.gradient(x, y); val net = (if (basse) 1 else -1) * (g.x * cos(a) + g.y * sin(a)) / hypot(g.x, g.y)
        if (mieux == null || net > mieux.third) mieux = Triple(x, y, net)
        if (net > 0.97) break
    }
    return mieux!!
}
/** Trois points, le plus venté a au moins 1,6 fois le gradient des autres. Renvoie aussi son rang. */
fun troisPoints(c: Carte, h: Hasard = alea): Pair<List<Pt>, Int>? {
    for (essai in 0 until 400) {
        val pts = List(3) { Pt(0.12 + h() * 0.76, 0.14 + h() * 0.72) }
        if (pts.indices.any { i -> (0 until i).any { j -> hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y) < 0.25 } }) continue
        if (pts.any { p -> listOf(c.bas, c.haut).any { hypot(p.x - it.x, p.y - it.y) < 0.11 } }) continue
        val f = pts.map { c.force(it.x, it.y) }; val bon = f.indexOf(f.max())
        if (f.indices.all { it == bon || f[bon] > 1.6 * f[it] }) return pts to bon
    }
    return null
}

/** Barbules d'un vent en nœuds (multiple de 5) : fanions de 50, grandes de 10, petite de 5. */
fun barbules(v: Int) = Triple(v / 50, v % 50 / 10, v % 10 / 5)
val CAPS = listOf("nord", "nord-est", "est", "sud-est", "sud", "sud-ouest", "ouest", "nord-ouest")

val JEUX = listOf("souffle", "isobares", "mot", "frise", "paires", "rafale")
/** Programme du jour : les six exercices dans un ordre stable, qui change chaque jour. */
fun programme(auj: Long): List<String> { val h = hasard(auj * 7919 + 13); h(); h(); return melanger(JEUX, h) }

/** Jours d'affilée avec au moins une activité ; aujourd'hui peut être encore à faire. */
fun serie(jours: Set<Long>, auj: Long): Int { var d = if (auj in jours) auj else auj - 1; var n = 0; while (d in jours) { n++; d-- }; return n }
