package fr.girouette.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.intl.LocaleList
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import fr.girouette.*
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.exp
import kotlin.math.floor
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.math.sqrt

// Les figures des cours et des études de cas. Les calculs sont dans Modeles.kt.

private fun vitesse(max: Double = 20.0, pas: Double = 5.0, titre: String = "Vent (m/s)") = Axe(0.0, max, pas, titre, unite = "m/s")
private fun hauteur(max: Double = 500.0, pas: Double = 100.0) = Axe(0.0, max, pas, "Hauteur (m)", lu = { "${nb(it, 0)} m" })
private fun heure(t: Double) = "${floor(t % 24).toInt()} h"
private const val TOUCHE = "Touche la courbe pour lire une valeur."
private fun signe(v: Double) = if (v > 0) "+" else ""

/** Affiche la figure `nom`. `bloc` porte les données propres aux frises. */
@Composable
fun Figure(nom: String, legende: String, bloc: Bloc? = null, fiches: List<Fiche> = emptyList()) = Column(Modifier.fillMaxWidth(), Arrangement.spacedBy(8.dp)) {
    when (nom) {
        "geo" -> Geo(); "journee" -> Journee(); "profil" -> Profil(); "moyenne" -> Moyenne()
        "doppler" -> Doppler(); "porte" -> Porte(); "vad" -> Vad(); "relief" -> ReliefFig()
        "repli" -> Repli(); "autocov" -> Autocov(); "valid" -> Valid()
        "inertie" -> InertieFig(); "hodo" -> Hodo(); "rhi", "c-rhi" -> Rhi(); "rafales" -> Rafales(); "analyse" -> AnalyseFig(); "penalite" -> Penalite()
        "courbe" -> CourbeAnglais(); "frise" -> Frise(bloc!!, fiches)
        "c-jet" -> CasJet(); "c-pluie" -> CasPluie(); "c-crete" -> CasCrete(); "c-hodo" -> CasHodo(); "c-repli" -> CasRepli(); "c-calage" -> CasCalage()
        "c-cnr" -> CasCnr(); "c-rampe" -> CasRampe(); "c-approche" -> CasApproche()
        else -> error("Figure inconnue : $nom")
    }
    if (legende.isNotEmpty()) Doux(legende, Styles.moyen)
}

// --- Fondamentaux ---
@Composable
private fun Geo() {
    val r = remember { Repere("Vent géostrophique selon la latitude", Axe(20.0, 70.0, 10.0, "Latitude (°)", lu = { "${nb(it, 0)}°" }), vitesse(50.0, 10.0)) }
    val g = regle("Gradient de pression", 0.5, 3.0, 0.1, 1.5) { "${nb(it)} hPa / 100 km" }; val lat = regle("Latitude", 20.0, 70.0, 1.0, 48.0) { "${nb(it, 0)}°" }
    val pts = remember(g.v) { courbe(20.0, 70.0, 51) { geostrophique(g.v, it) } }; val v = geostrophique(g.v, lat.v)
    FigureLue(r, listOf(Serie("", pts)), true, "V géostrophique : ${nb(v)} m/s, soit ${nb(v * 1.944, 0)} nœuds") { ligne(pts.filter { it.y <= 50 }); if (v <= 50) points(listOf(Pt(lat.v, v)), rayon = 5f) }
    Reglage(g); Reglage(lat)
}
@Composable
private fun Journee() {
    val r = remember { Repere("Vitesse du vent selon l’heure et la hauteur, de midi à midi", Axe(12.0, 36.0, 6.0, "Heure solaire", texte = ::heure), Axe(0.0, 2000.0, 500.0, "Hauteur (m)"), 240f) }
    FigureChamp(r, 72, 50, ::cycle, { unique(it) }, suite(1.0, 13.0, 25), "Vent (m/s)", { t, z, v -> "${heure(t)}, ${nb(z, 0)} m : ${nb(v!!, 0)} m/s" }, "Touche le schéma pour lire une valeur.") {
        contour(courbe(12.0, 18.4, 40) { convective(it)!! }); contour(courbe(31.1, 36.0, 40) { convective(it)!! }); contour(courbe(18.6, 33.9, 40) { stable(it)!! })
        note("Convective", 15.0, 800.0, Ancre.MILIEU); note("Résiduelle", 25.0, 1050.0, Ancre.MILIEU); note("Stable", 24.0, 60.0, Ancre.MILIEU)
    }
}
private val STABILITES = listOf(-0.02 to "Instable, L = −50 m", -0.005 to "Peu instable, L = −200 m", 0.0 to "Neutre", 0.005 to "Stable, L = 200 m", 0.02 to "Très stable, L = 50 m")
private val RUGOSITES = listOf(0.0002 to "mer", 0.005 to "sol nu", 0.03 to "prairie", 0.1 to "cultures", 0.5 to "bocage")
@Composable
private fun Profil() {
    val r = remember { Repere("Profil vertical normalisé selon la stabilité", Axe(0.0, 1.6, 0.4, "Vent / vent à 100 m", d = 1, dl = 2), hauteur(200.0, 50.0)) }
    val i = regle("Stabilité", 0.0, 4.0, 1.0, 4.0) { STABILITES[it.toInt()].second }; val z = regle("Rugosité z_{0}", 0.0, 4.0, 1.0, 2.0) { RUGOSITES[it.toInt()].let { (v, lieu) -> "${court(v)} m, $lieu" } }
    val inv = STABILITES[i.rang].first; val z0 = RUGOSITES[z.rang].first
    fun tr(q: Double) = suite(5.0, 200.0, 60).map { Pt(ventMO(it, z0, q) / ventMO(100.0, z0, q), it) }
    val a = tr(inv); val n = tr(0.0)
    FigureLue(r, listOf(Serie("courant", a), Serie("neutre", n)), false, "Exposant α : ${nb(alpha(z0, inv), 2)}" + if (inv == 0.02) ". Au-delà de z = L, la formule sort de son domaine." else "", listOf("s1" to "Profil choisi", "ref" to "Neutre")) { ligne(n, Trait.REF); ligne(a) }
    Reglage(i); Reglage(z)
}
@Composable
private fun Moyenne() {
    val r = remember { Repere("Signal de vent de dix minutes et moyenne glissante", Axe(0.0, 10.0, 2.0, "Temps (min)", d = 1, lu = { "${nb(it)} min" }), vitesse(16.0, 4.0)) }
    val brut = remember { serieVent() }; var k by rememberSaveable { mutableStateOf(60) }
    val pts = remember(k) { glissante(brut, k).mapIndexed { i, v -> Pt((i + k / 2.0) / 60, v) } }
    FigureLue(r, listOf(Serie("", pts)), true, "Maximum de la moyenne glissante : ${nb(pts.maxOf { it.y })} m/s. Moyenne : ${nb(brut.average())} m/s", listOf("s1" to "Moyenne glissante", "brut" to "Signal à 1 Hz")) { ligne(brut.mapIndexed { i, v -> Pt(i / 60.0, v) }, Trait.BRUT); ligne(pts) }
    Puces(listOf(3 to "3 s", 10 to "10 s", 60 to "1 min", 180 to "3 min"), k) { k = it }
}

// --- Lidar ---
@Composable
private fun Doppler() {
    val r = remember { Repere("Densité spectrale autour de 80 MHz", Axe(40.0, 120.0, 20.0, "Fréquence (MHz)", lu = { "${nb(it, 0)} MHz" }), Axe(0.8, 2.0, 0.4, "Densité spectrale (bruit = 1)", d = 1, dl = 2)) }
    val v = regle("Vitesse radiale", -25.0, 25.0, 1.0, 12.0) { "${nb(it, 0)} m/s" + if (it > 0) ", éloignement" else if (it < 0) ", rapprochement" else "" }; val c = regle("CNR", -35.0, -12.0, 1.0, -18.0) { "${nb(it, 0)} dB" }
    val sp = remember(v.v, c.v) { spectre(v.v, c.v) }; val pts = sp.f.mapIndexed { i, f -> Pt(f, sp.y[i]) }
    FigureLue(r, listOf(Serie("", pts)), true, "Vitesse estimée : ${nb(sp.estime)} m/s" + if (abs(sp.estime - v.v) > 1.5) ". Le maximum retenu est un pic de bruit." else "") { verticale(80.0); note("vent nul", 80.0, 1.93, dx = 5f); ligne(pts.map { Pt(it.x, min(2.0, it.y)) }) }
    Reglage(v); Reglage(c)
}
@Composable
private fun Porte() {
    val r = remember { Repere("Jet étroit, profil réel et profil restitué", vitesse(), hauteur()) }; val z = remember { suite(50.0, 500.0, 91) }
    val l = regle("Longueur sondée", 20.0, 200.0, 10.0, 100.0) { "${nb(it, 0)} m" }
    val vrai = remember { z.map { Pt(jetEtroit(it), it) } }; val vu = remember(l.v) { val f = vuParPorte(l.v, profil = ::jetEtroit); z.map { Pt(f(it), it) } }
    FigureLue(r, listOf(Serie("réel", vrai), Serie("vu", vu)), false, "Maximum réel : ${nb(vrai.maxOf { it.x })} m/s. Maximum vu : ${nb(vu.maxOf { it.x })} m/s", listOf("s1" to "Vu par le lidar", "ref" to "Réel")) { ligne(vrai, Trait.REF); ligne(vu) }
    Reglage(l)
}
private fun azimuts(nom: String) = Repere(nom, Axe(0.0, 360.0, 90.0, "Azimut du faisceau (°)", lu = { "${nb(it, 0)}°" }), Axe(-8.0, 8.0, 4.0, "Vitesse radiale (m/s), positive en éloignement", dl = 2, unite = "m/s"))
private fun Ajustement.trace() = courbe(0.0, 360.0, 121, ::radiale)
@Composable
private fun Vad() {
    val r = remember { azimuts("Vitesse radiale selon l’azimut et sinusoïde ajustée") }; var secteur by rememberSaveable { mutableStateOf(360) }
    val v = regle("Vent réel", 0.0, 20.0, 1.0, 10.0) { "${nb(it, 0)} m/s" }; val d = regle("Direction", 0.0, 350.0, 10.0, 240.0) { "${nb(it, 0)}°" }; val w = regle("Vitesse verticale", -5.0, 3.0, 0.5, 0.5) { "${nb(it)} m/s" }; val b = regle("Bruit et turbulence", 0.0, 1.5, 0.1, 0.4) { "σ = ${nb(it)} m/s" }
    val pts = balayer(v.v, d.v, w.v, bruit = b.v, secteur = secteur.toDouble()); val a = ajuster(pts, 75.0)
    FigureLue(r, listOf(Serie("ajusté", a.trace())), true, "Restitué : ${nb(a.vit)} m/s, ${nb(a.dir, 0)}°, w = ${nb(a.w)} m/s. Résidu : ${nb(a.residu, 2)} m/s", listOf("s2 rond" to "Mesures", "s1" to "Ajustement")) {
        ligne(a.trace().map { Pt(it.x, it.y.coerceIn(-8.0, 8.0)) }); points(pts.filter { abs(it.y) <= 8 }, Trait.S2)
    }
    Puces(listOf(360 to "Cercle complet", 90 to "Un quadrant"), secteur) { secteur = it }
    Reglage(v); Reglage(d); Reglage(w); Reglage(b)
}
@Composable
private fun ReliefFig() {
    val r = remember { azimuts("Balayage conique avec un gradient de vitesse verticale") }
    val g = regle("Gradient ∂w/∂x", -20.0, 20.0, 2.0, -8.0) { "${nb(it, 0)} × 10⁻³ s⁻¹" + if (it < 0) ", crête" else if (it > 0) ", creux" else ", terrain plat" }; val e = regle("Élévation", 50.0, 80.0, 5.0, 60.0) { "${nb(it, 0)}°" }
    val pts = balayer(10.0, 270.0, elev = e.v, gradW = g.v / 1000); val a = ajuster(pts, e.v); val e0 = ajuster(balayer(10.0, 270.0, elev = e.v), e.v)
    FigureLue(r, listOf(Serie("ajusté", a.trace()), Serie("sans relief", e0.trace())), true, "Vent réel : 10 m/s. Restitué : ${nb(a.vit)} m/s (${if (a.vit > 10.005) "+" else ""}${nb((a.vit - 10) * 10, 0)} %). Résidu : ${nb(a.residu, 2)} m/s", listOf("s2 rond" to "Mesures", "s1" to "Ajustement", "ref" to "Sans relief")) {
        ligne(e0.trace(), Trait.REF); ligne(a.trace()); points(pts, Trait.S2, 3.5f)
    }
    Reglage(g); Reglage(e)
}

// --- Précision, installation ---
@Composable
private fun Repli() {
    val r = remember { Repere("Vitesse radiale réelle et vitesse lue", Axe(-40.0, 40.0, 20.0, "Vitesse radiale (m/s)", unite = "m/s"), hauteur(1500.0, 300.0)) }
    val vrai = remember { suite(50.0, 1500.0, 146).map { Pt(9 + 19 * (1 - exp(-it / 650)), it) } }; val b = regle("Bande passante", 30.0, 100.0, 5.0, 50.0) { "${nb(it, 0)} MHz" }
    val vm = bande(b.v); val lu = vrai.map { Pt(replier(it.x, vm), it.y) }; val i = (1 until lu.size).firstOrNull { abs(lu[it].x - lu[it - 1].x) > vm } ?: lu.size
    FigureLue(r, listOf(Serie("réelle", vrai), Serie("lue", lu)), false, "Vitesse maximale mesurable : ± ${nb(vm)} m/s" + if (vm > 27.2) ". Aucun repliement." else "", listOf("s1" to "Vitesse lue", "ref" to "Vitesse réelle")) {
        verticale(-vm); verticale(vm); ligne(vrai, Trait.REF); ligne(lu.take(i)); ligne(lu.drop(i))
    }
    Reglage(b)
}
@Composable
private fun Autocov() {
    val r = remember { Repere("Autocovariance de la vitesse verticale", Axe(0.0, 60.0, 15.0, "Décalage (s)", lu = { "${nb(it, 0)} s" }), Axe(0.0, 1.6, 0.4, "Autocovariance de w (m²/s²)", d = 1, dl = 2, unite = "m²/s²")) }
    val b = regle("Bruit de la radiale", 0.0, 0.8, 0.1, 0.6) { "σ = ${nb(it)} m/s" }; fun air(t: Double) = 0.8 * exp(-(t / 38).pow(0.9))
    val pts = courbe(0.0, 60.0, 31) { air(it) + if (it == 0.0) b.v * b.v else 0.0 }
    FigureLue(r, listOf(Serie("", pts)), true, "Variance mesurée : ${nb(0.8 + b.v * b.v, 2)}. Air seul : ${nb(0.8, 2)} m²/s²", listOf("s1 rond" to "Mesure", "ref" to "Prolongement vers zéro")) { ligne(courbe(0.0, 60.0, 61, ::air), Trait.REF); points(pts, rayon = 3.5f) }
    Reglage(b)
}
@Composable
private fun Valid() {
    val r = remember { Repere("Vent du lidar selon le vent du mât", Axe(0.0, 20.0, 5.0, "Mât (m/s)"), vitesse(titre = "Lidar (m/s)"), 300f) }; var etroite by rememberSaveable { mutableStateOf(false) }
    val b = regle("Biais", -10.0, 10.0, 1.0, -5.0) { "${signe(it)}${nb(it, 0)} %" }; val d = regle("Dispersion", 0.1, 1.0, 0.1, 0.3) { "σ = ${nb(it)} m/s" }
    val pts = remember(etroite, b.v, d.v) { val h = hasard(42); val a = if (etroite) 4.0 else 3.0; val c = if (etroite) 8.0 else 18.0; List(120) { val x = a + (c - a) * h(); Pt(x, max(0.0, x * (1 + b.v / 100) + d.v * normale(h))) } }; val m = regression(pts)
    Graphe(r) { ligne(listOf(Pt(0.0, 0.0), Pt(20.0, 20.0)), Trait.REF); points(pts, rayon = 2.6f) }
    Legende(listOf("s1 rond" to "Moyennes de 10 min", "ref" to "Égalité")); Valeur("R² : ${nb(m.r2, 3)}. Écart moyen : ${signe(m.biais)}${nb(m.biais)} %")
    Puces(listOf(false to "3 à 18 m/s", true to "4 à 8 m/s"), etroite) { etroite = it }
    Reglage(b); Reglage(d)
}

// --- Phénomènes ---
@Composable
private fun InertieFig() {
    val r = remember { plan("Hodographe de l’oscillation d’inertie", 0.0, 20.0, -5.0, 5.0) }; val q = remember { Repere("Vitesse au cours de la nuit", Axe(0.0, 12.0, 3.0, "Heures après le découplage"), vitesse(16.0, 4.0), 170f) }
    val t = regle("Temps écoulé", 0.0, 12.0, 0.5, 6.0) { "${nb(it)} h" }; val p = inertie(t.v); val v = hypot(p.x, p.y); val origine = Pt(0.0, 0.0)
    Graphe(r) { ligne(suite(0.0, t.v, 60).map { inertie(it) }, Trait.REF); fleche(origine, Pt(10.0, 0.0), Trait.S2); fleche(origine, p, Trait.S1); note("équilibre", 10.0, 0.0, Ancre.MILIEU, dy = 18f) }
    Legende(listOf("s1" to "Vent", "s2" to "Équilibre", "ref" to "Trajectoire")); Valeur("Vent : ${nb(v)} m/s, soit ${nb(v * 10, 0)} % de l’équilibre")
    Reglage(t)
    Graphe(q) { horizontale(10.0); note("équilibre", 6.0, 10.0, Ancre.MILIEU, dy = 15f); ligne(courbe(0.0, 12.0, 97) { inertie(it).let { w -> hypot(w.x, w.y) } }); points(listOf(Pt(t.v, v)), rayon = 5f) }
}
@Composable
private fun Hodo() {
    val r = remember { plan("Hodographe entre 500 et 1 500 mètres", -5.0, 15.0, 0.0, 20.0) }; val bas = versUV(10.0, 215.0); val origine = Pt(0.0, 0.0)
    val c = regle("Contraste de température", 0.0, 3.0, 0.25, 1.5) { "${nb(it, 2)} K / 100 km" }; val d = regle("Air chaud vers", 0.0, 345.0, 15.0, 180.0) { "${nb(it, 0)}°" }
    val t = thermique(bas, c.v, d.v); val a = if (abs(t.advection) < 0.02) "nulle" else if (t.advection > 0) "chaude" else "froide"
    Graphe(r) { fleche(origine, bas, Trait.S2); fleche(origine, t.haut, Trait.S1); fleche(bas, t.haut, Trait.REF); note("500 m", bas.x, bas.y, Ancre.FIN, -8f, 16f) }
    Legende(listOf("s2" to "Vent à 500 m", "s1" to "Vent à 1 500 m", "ref" to "Vent thermique"))
    Valeur("Rotation : ${nb(abs(t.rotation), 0)}°${if (t.rotation > 0.5) " à droite" else if (t.rotation < -0.5) " à gauche" else ""}. Advection $a" + if (a == "nulle") "" else ", ${nb(t.advection)} K/h")
    Reglage(c); Reglage(d)
}
@Composable
private fun Rhi() {
    val r = remember { Repere("Coupe verticale de la vitesse radiale entre le lidar et la montagne", Axe(0.0, 6.0, 1.0, "Distance au lidar (km)"), Axe(0.0, 2000.0, 500.0, "Hauteur (m)")) }
    FigureChamp(r, 72, 50, ::coupe, { divergent(it) }, suite(-18.0, 18.0, 37), "Vitesse radiale (m/s)", { x, z, v -> if (v == null) "Relief" else "${nb(x)} km, ${nb(z, 0)} m : ${nb(v, 0)} m/s" }, "Touche la coupe pour lire une valeur.") { note("Relief", 5.05, 120.0, Ancre.MILIEU) }
}
@Composable
private fun Rafales() {
    val r = remember { Repere("Vent horizontal au passage d’un front de rafales", Axe(-10.0, 40.0, 10.0, "Minutes après le passage"), Axe(0.0, 2000.0, 500.0, "Hauteur (m)")) }
    FigureChamp(r, 75, 50, ::frontRafales, { fort(it) }, suite(2.0, 22.0, 21), "Vent (m/s)", { t, z, v -> "${nb(t, 0)} min, ${nb(z, 0)} m : ${nb(v!!, 0)} m/s" }, "Touche le schéma pour lire une valeur.")
}
@Composable
private fun AnalyseFig() {
    val r = remember { Repere("Densités de probabilité de l’ébauche, de l’observation et de l’analyse", Axe(2.0, 20.0, 3.0, "Vent à 200 m (m/s)"), Axe(0.0, 0.8, 0.2, "Densité de probabilité", d = 1)) }
    val b = regle("Erreur de l’ébauche", 0.6, 3.0, 0.2, 2.0) { "σ = ${nb(it)} m/s" }; val y = regle("Erreur d’observation", 0.6, 3.0, 0.2, 1.0) { "σ = ${nb(it)} m/s" }; val a = analyser(9.0, b.v, 13.0, y.v)
    fun g(m: Double, e: Double) = courbe(2.0, 20.0, 181) { exp(-0.5 * ((it - m) / e).pow(2)) / (e * sqrt(2 * PI)) }
    Graphe(r) { ligne(g(9.0, b.v), Trait.REF); ligne(g(13.0, y.v), Trait.S2); ligne(g(a.valeur, a.sigma)) }
    Legende(listOf("s1" to "Analyse", "s2" to "Observation", "ref" to "Ébauche")); Valeur("Analyse : ${nb(a.valeur)} m/s, σ = ${nb(a.sigma)} m/s. Poids de l’observation : ${nb(a.poids * 100, 0)} %")
    Reglage(b); Reglage(y)
}
@Composable
private fun Penalite() {
    val r = remember { Repere("Épisode de vent observé et prévu", Axe(0.0, 24.0, 6.0, "Heure", lu = ::heure), vitesse(16.0, 4.0)) }
    val d = regle("Décalage de la prévision fine", -4.0, 4.0, 0.5, 2.5) { if (it == 0.0) "aucun" else "${nb(abs(it))} h ${if (it > 0) "de retard" else "d’avance"}" }
    fun tr(f: (Double) -> Double) = courbe(0.0, 24.0, 97, f)
    val fine = tr { episode(it - d.v) }
    val vrai = tr(::episode)
    val lisse = tr(::lissee)
    FigureLue(r, listOf(Serie("observé", vrai), Serie("fine", fine), Serie("lisse", lisse)), true, "Erreur quadratique : prévision fine ${nb(erreur { episode(it - d.v) })} m/s, prévision lisse ${nb(erreur(::lissee))} m/s", listOf("s2" to "Observé", "s1" to "Prévision fine", "ref" to "Prévision lisse")) { ligne(lisse, Trait.REF); ligne(vrai, Trait.S2); ligne(fine) }
    Reglage(d)
}

// --- Autres cours ---
@Composable
private fun Evenement(titre: String, texte: String) = Column(Modifier.heightIn(min = 120.dp).annonce(), Arrangement.spacedBy(4.dp)) { Texte(titre, Styles.rang.copy(fontSize = 20.sp)); Texte(texte) }

private class BarreFrise(val nom: String, val x: Float, val w: Float, val cote: Ancre, val etage: Int)
/** Frise : périodes en barres, événements en points, lus au curseur ou en touchant la ligne. */
@Composable
private fun Frise(bloc: Bloc, fiches: List<Fiche>) {
    val c = LocalCouleurs.current; val mesure = rememberTextMeasurer(); val a = bloc.debut; val b = bloc.fin
    val ev = remember { fiches.filter { it.an != null && it.an in a..b } }; fun px(v: Number) = 8 + (v.toFloat() - a) / (b - a) * (L - 16)
    // Chaque période prend la première ligne où sa barre et son nom tiennent sans rien toucher.
    val barres = remember {
        val etages = mutableListOf<MutableList<Pair<Float, Float>>>()
        bloc.periodes.map { p ->
            val x = px(max(a, p.debut)); val w = max(3f, px(min(b, p.fin)) - x - 2); val t = p.nom.length * 6.6f + 4; val cote = if (t < w) Ancre.MILIEU else if (x + w + 5 + t < L) Ancre.DEBUT else Ancre.FIN
            val g = if (cote == Ancre.FIN) x - 5 - t else x; val d = if (cote == Ancre.DEBUT) x + w + 5 + t else x + w
            val n = etages.indexOfFirst { l -> l.all { (u, v) -> d < u || g > v } }.let { if (it < 0) { etages += mutableListOf<Pair<Float, Float>>(); etages.lastIndex } else it }
            etages[n] += g to d; BarreFrise(p.nom, x, w, cote, n)
        }
    }
    val base = 14f + (barres.maxOf { it.etage } + 1) * 26 + 24; val h = base + 34
    val i = regle("Événement", 0.0, ev.lastIndex.toDouble(), 1.0, floor(ev.size / 2.0)) { "${it.toInt() + 1} sur ${ev.size}" }; val f = ev[i.rang]
    Canvas(Modifier.fillMaxWidth().aspectRatio(L / h).semantics { contentDescription = "Frise chronologique" }.pointerInput(Unit) { detectTapGestures { o -> val x = o.x * L / size.width; i.rang = ev.indices.minBy { abs(px(ev[it].an!!) - x) } } }) {
        val k = size.width / L; val r = Repere("", Axe(0.0, 1.0, 1.0, ""), Axe(0.0, 1.0, 1.0, "")); val t = Trace(this, r, c, mesure, k)
        for (p in barres) {
            val y = 8f + p.etage * 26; val coin = CornerRadius(2 * k); drawRoundRect(c.creux, Offset(p.x * k, y * k), Size(p.w * k, 20 * k), coin); drawRoundRect(c.trait, Offset(p.x * k, y * k), Size(p.w * k, 20 * k), coin, style = Stroke(k))
            t.texte(p.nom, when (p.cote) { Ancre.MILIEU -> p.x + p.w / 2; Ancre.DEBUT -> p.x + p.w + 5; Ancre.FIN -> p.x - 5 }, y + 14, p.cote, c.encre, gras = true)
        }
        t.segment(8f, base, L - 8, base, c.doux)
        val u = listOf(1000, 500, 250, 100, 50, 25, 20, 10).firstOrNull { (b - a) / it.toDouble() >= 3 } ?: 10
        for (v in (ceil(a / u.toDouble()).toInt() * u)..b step u) t.texte(if (v < 0) "−${-v}" else "$v", px(v).coerceIn(16f, L - 16), base + 24, Ancre.MILIEU)
        for (e in ev) { drawCircle(c.fond, 4 * k, Offset(px(e.an!!) * k, base * k)); drawCircle(c.doux, 3 * k, Offset(px(e.an) * k, base * k)) }
        drawCircle(c.fond, 7.75f * k, Offset(px(f.an!!) * k, base * k)); drawCircle(c.s1, 6.5f * k, Offset(px(f.an) * k, base * k))
    }
    Reglage(i); Evenement("${annee(f)} : ${f.s}", f.x)
}

private class Forme(val nom: String, val f: (Double) -> Double, val avant: String, val cle: String, val apres: String, val note: String, val ref: ((Double) -> Double)? = null)
private val FORMES = listOf(
    Forme("Palier", { 5 + 8 * min(1.0, it / 10) }, "Wind speed rose steadily to 13 m/s, then ", "levelled off", ".", "Hausse régulière, puis palier. Levelled off : s’est stabilisé."),
    Forme("Chute", { 14 - 10 / (1 + exp(-(it - 13) * 2.2)) }, "Wind speed ", "plunged by", " 10 m/s around 13:00.", "Baisse forte et rapide. By donne l’écart."),
    Forme("Oscillation", { 10 + 2.5 * sin(it * 1.3) }, "Wind speed ", "fluctuated around", " 10 m/s throughout the day.", "Variations sans tendance autour d’une valeur."),
    Forme("Pic", { 6 + 10 * cloche(it, 15.0, 2.2) }, "Wind speed ", "peaked at", " 16 m/s at 15:00 before easing.", "Peak at donne la valeur du maximum."),
    Forme("Retard", { 6 + 9 * cloche(it, 14.0, 3.0) }, "The model (solid) ", "lags the observations by", " three hours.", "Le modèle suit avec retard. By donne la durée.") { 6 + 9 * cloche(it, 11.0, 3.0) },
)
@Composable
private fun CourbeAnglais() {
    val r = remember { Repere("Forme de courbe à décrire", Axe(0.0, 24.0, 6.0, "Time (h)"), Axe(0.0, 20.0, 5.0, "Wind speed (m/s)"), 190f) }; var i by rememberSaveable { mutableStateOf(0) }; val f = FORMES[i]
    Graphe(r) { f.ref?.let { ligne(courbe(0.0, 24.0, 121, it), Trait.REF) }; ligne(courbe(0.0, 24.0, 121, f.f)) }
    Puces(FORMES.mapIndexed { n, x -> n to x.nom }, i) { i = it }
    Column(Modifier.heightIn(min = 120.dp).annonce(), Arrangement.spacedBy(6.dp)) {
        Texte(buildAnnotatedString { withStyle(SpanStyle(localeList = LocaleList("en"))) { append(f.avant.replace(" m/s", "\u00a0m/s")); withStyle(SpanStyle(fontWeight = FontWeight.Medium, textDecoration = TextDecoration.Underline)) { append(f.cle) }; append(f.apres.replace(" m/s", "\u00a0m/s")) } }, Styles.rang.copy(fontWeight = FontWeight.Normal, fontSize = 20.sp))
        Texte(f.note)
    }
}

// --- Études de cas ---
/** Deux profils ou deux séries à comparer, avec leur tableau. */
@Composable
private fun Deux(r: Repere, a: Serie, b: Serie, parX: Boolean, trait: Trait, noms: Pair<String, String>, tetes: List<String>, k: Int, dessous: Trace.() -> Unit = {}, dessus: Trace.() -> Unit = {}) {
    fun cle(p: Pt) = if (parX) p.x else p.y
    fun val2(p: Pt) = if (parX) p.y else p.x
    val axe = if (parX) r.x else r.y
    FigureLue(r, listOf(a, b), parX, TOUCHE, listOf("s1" to noms.first, (if (trait == Trait.REF) "ref" else "s2") to noms.second)) { dessous(); ligne(b.pts, trait); ligne(a.pts); dessus() }
    Valeurs(tetes, pas(a.pts, k).map { p -> listOf(axe.lu(cle(p)), nb(val2(p)), b.pts.firstOrNull { abs(cle(it) - cle(p)) < 1e-6 }?.let { nb(val2(it)) } ?: "–") })
}
@Composable
private fun CasJet() {
    val r = remember { Repere("Profils mesuré et prévu à 3 h", vitesse(), hauteur(600.0)) }; val z = suite(40.0, 600.0, 57)
    Deux(r, Serie("lidar", z.map { Pt(11 * (1 - exp(-it / 70)) + 5.6 * cloche(it, 220.0, 100.0), it) }), Serie("modèle", z.map { Pt(11 * (1 - exp(-it / 50)), it) }), false, Trait.REF, "Lidar" to "Modèle", listOf("Hauteur", "Lidar (m/s)", "Modèle (m/s)"), 4) { points(listOf(Pt(2.0, 10.0)), Trait.S2, 5f); note("mât, 10 m", 2.0, 10.0, Ancre.MILIEU, dy = -11f) }
}
@Composable
private fun CasPluie() {
    val x = Axe(0.0, 60.0, 15.0, "Temps (min)", lu = { "${nb(it, 0)} min" }); val r = remember { Repere("Vitesse verticale à 300 m", x, Axe(-8.0, 4.0, 4.0, "Vitesse verticale w (m/s)", unite = "m/s"), 170f) }; val q = remember { Repere("CNR à 300 m", x, Axe(-20.0, -8.0, 4.0, "CNR (dB)", unite = "dB"), 150f) }
    val (g, c) = remember { val t = suite(0.0, 60.0, 121); val h = hasard(9); fun a(v: Double) = 1 / (1 + exp(-(v - 27) / 1.2))
        t.map { Pt(it, normale(h) * 0.6 * (1 - a(it)) - 6 * a(it) + normale(h) * 0.35 * a(it)) } to t.map { Pt(it, -17 + 6 * a(it) + normale(h) * 0.5) } }
    FigureLue(r, listOf(Serie("w", g)), true, TOUCHE) { ligne(g) }; FigureLue(q, listOf(Serie("", c)), true, "") { ligne(c) }
    Valeurs(listOf("Temps", "w (m/s)", "CNR (dB)"), pas(g, 10).mapIndexed { i, p -> listOf("${nb(p.x, 0)} min", nb(p.y), nb(c[i * 10].y)) })
}
@Composable
private fun ParDirection(nom: String, y: Axe, pts: List<Pt>, tete: String, d: Int) {
    val r = remember { Repere(nom, Axe(0.0, 360.0, 90.0, "Direction du vent (°)", texte = { "${nb(it, 0)}°" }, lu = { "${nb(it, 0)}°" }), y) }
    FigureLue(r, listOf(Serie("", pts)), true, "Touche un point pour lire une valeur.") { horizontale(0.0); points(pts) }
    Valeurs(listOf("Direction", tete), pas(pts, 3).map { listOf("${nb(it.x, 0)}°", nb(it.y, d)) })
}
@Composable
private fun CasCrete() = ParDirection("Écart entre lidar et mât selon la direction du vent", Axe(-12.0, 4.0, 4.0, "Écart lidar − mât (%)", unite = "%"), remember { val h = hasard(21); courbe(0.0, 350.0, 36) { -8 * sin(rad(it)).pow(2) + 0.5 * normale(h) } }, "Écart (%)", 1)
@Composable
private fun CasCalage() = ParDirection("Vitesse verticale moyenne selon la direction du vent", Axe(-0.3, 0.3, 0.1, "w moyen pour 10 m/s (m/s)", d = 1, dl = 2, unite = "m/s"), remember { val h = hasard(17); courbe(0.0, 350.0, 36) { 0.17 * sin(rad(it - 40)) + 0.018 * normale(h) } }, "w (m/s)", 2)
@Composable
private fun CasHodo() {
    val n = listOf(Triple(100, 205, 6.0), Triple(200, 216, 8.0), Triple(300, 225, 9.2), Triple(500, 230, 10.0), Triple(750, 238, 11.0), Triple(1000, 246, 12.0), Triple(1250, 253, 13.0), Triple(1500, 260, 14.0))
    val r = remember { plan("Hodographe mesuré de 100 à 1 500 mètres", 0.0, 15.0, 0.0, 10.0) }; val p = n.map { (_, d, v) -> versUV(v, d.toDouble()) }
    Graphe(r) { ligne(p, Trait.REF); points(p); note("100 m", p[0].x, p[0].y, dx = 8f, dy = 14f); note("500 m", p[3].x, p[3].y, dx = 8f, dy = -6f); note("1000 m", p[5].x, p[5].y, dx = 8f, dy = -6f); note("1500 m", p[7].x, p[7].y, Ancre.FIN, 6f, 18f) }
    Valeurs(listOf("Hauteur", "Direction", "Vent (m/s)"), n.map { (z, d, v) -> listOf("$z m", "$d°", nb(v)) })
}
@Composable
private fun CasRepli() {
    val r = remember { Repere("Vitesse radiale lue selon la hauteur", Axe(-20.0, 20.0, 10.0, "Vitesse radiale (m/s), positive en éloignement", unite = "m/s"), hauteur(1600.0, 400.0), 260f) }
    val brut = remember { val h = hasard(8); suite(100.0, 1600.0, 76).map { Pt(replier(6 + 19.5 * (1 - exp(-it / 790)) + 0.25 * normale(h), 19.4), it) } }; val k = brut.indexOfFirst { it.x < 0 }; val net = brut.mapIndexed { i, p -> if (i >= k && p.x > 0) Pt(p.x - 38.8, p.y) else p }
    FigureLue(r, listOf(Serie("", net)), false, TOUCHE) { verticale(0.0); ligne(net.take(k)); ligne(net.drop(k)) }
    Valeurs(listOf("Hauteur", "Radiale (m/s)"), pas(net, 6).map { listOf("${nb(it.y, 0)} m", nb(it.x)) })
}
@Composable
private fun CasCnr() {
    val r = remember { Repere("Profils de CNR, veille et jour", Axe(-30.0, -5.0, 5.0, "CNR (dB)", unite = "dB"), hauteur(2400.0, 400.0), 260f) }
    val (j, v) = remember { val z = suite(100.0, 2400.0, 116); val h = hasard(4); fun b() = 0.35 * normale(h)
        fun profil(f: (Double) -> Double) = z.map { q -> val x = f(q) + b(); val s = -29 + b(); Pt(max(s, x), q) }
        profil { -12 - it / 300 - 15 / (1 + exp((900 - it) / 45)) } to profil { -10 - it / 260 - 9 / (1 + exp((2050 - it) / 70)) } }
    Deux(r, Serie("jour", j), Serie("veille", v), false, Trait.REF, "Après le front" to "Veille", listOf("Hauteur", "Après (dB)", "Veille (dB)"), 10, dessous = { verticale(-23.0) }) { note("seuil", -23.0, 2280.0, Ancre.FIN, -5f) }
}
@Composable
private fun CasRampe() {
    fun hm(v: Double) = "${floor(v + 1e-9).toInt()} h ${((v % 1) * 60).roundToInt().rem(60).toString().padStart(2, '0')}"
    fun m(c: Double, x: Double) = 6 + 9 / (1 + exp(-(x - c) / 0.07))
    val r = remember { Repere("Vent mesuré en amont et prévision du modèle sur le site", Axe(12.0, 18.0, 1.0, "Heure", texte = { "${nb(it, 0)} h" }, lu = ::hm), vitesse()) }
    val (mod, amont) = remember { val t = suite(12.0, 18.0, 73); val h = hasard(13); t.map { Pt(it, m(16 + 2 / 3.0, it)) } to t.filter { it <= 14.51 }.map { Pt(it, m(14 + 1 / 3.0, it) + 0.35 * normale(h)) } }
    Deux(r, Serie("modèle", mod), Serie("amont", amont), true, Trait.S2, "Modèle, sur ton site" to "Lidar, 45 km en amont", listOf("Heure", "Modèle (m/s)", "Amont (m/s)"), 6, dessous = { verticale(14.5) }) { note("maintenant", 14.5, 18.6, dx = 5f) }
}
@Composable
private fun CasApproche() {
    val r = remember { Repere("Vent de face le long de l’axe d’approche", Axe(0.0, 6.0, 1.0, "Distance au seuil de piste (km)", lu = { "${nb(it)} km" }), vitesse(12.0, 3.0, "Vent de face (m/s)")) }
    val p = remember { val h = hasard(31); courbe(0.0, 6.0, 61) { 1 + 9 / (1 + exp(-(it - 2.2) / 0.22)) + 0.12 * normale(h) } }
    FigureLue(r, listOf(Serie("", p)), true, TOUCHE) { ligne(p); note("← sens de l’avion", 5.9, 11.1, Ancre.FIN) }
    Valeurs(listOf("Distance", "Vent de face (m/s)"), pas(p, 5).map { listOf("${nb(it.x)} km", nb(it.y)) })
}
