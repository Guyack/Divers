package fr.girouette

import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cbrt
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.ln
import kotlin.math.max
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sqrt

// Applications numériques du cours sur le vent. Chaque énoncé tire ses valeurs au hasard.

private fun rond(x: Double) = floor(x + 0.5)

/** `d` : décimales de la réponse, `tol` : écart relatif accepté, `pieges` : réponses fausses reconnues et leur explication. */
class Enonce(val q: String, val unite: String, val rep: Double, val d: Int, val tol: Double, val pieges: List<Pair<Double, String>>, val solution: String)
/** Tire une valeur au hasard parmi celles proposées. */
class Tirage(private val h: Hasard) { operator fun invoke(vararg l: Double) = l[floor(h() * l.size).toInt()] }
class Modele(val cours: String, val nom: String, val faire: (Tirage) -> Enonce)
class Verdict(val ok: Boolean, val message: String? = null)

fun corriger(c: Enonce, v: Double): Verdict {
    fun pres(a: Double, b: Double, tol: Double) = abs(a - b) <= max(abs(b) * tol, 0.51 * 10.0.pow(-c.d))
    if (pres(v, c.rep, c.tol)) return Verdict(true)
    return Verdict(false, c.pieges.firstOrNull { (p) -> pres(v, p, 0.03) && !pres(p, c.rep, c.tol) }?.second)
}

val CALCULS: Map<String, Modele> = linkedMapOf(
    "forces-vg" to Modele("forces", "Vent géostrophique") { t ->
        val km = t(180.0, 220.0, 250.0, 300.0, 350.0, 400.0); val lat = t(40.0, 44.0, 48.0, 52.0, 60.0); val f = coriolis(lat); val g = 400.0 / (km * 1000.0); val rep = g / (1.2 * f)
        Enonce("Deux isobares espacées de 4 hPa sont distantes de ${court(km)} km, à ${court(lat)}° de latitude. Avec ρ = 1,2 kg/m^{3}, quel est le vent géostrophique ?", "m/s", rep, 1, 0.05,
            listOf(g / (1.2 * 2.0 * 7.292e-5) to "Tu as pris f = 2Ω : il manque sin φ.", rep / 100.0 to "Convertis les hPa en Pa.", rep * 1.2 to "Il manque la masse volumique."),
            "f = 2 × 7,29·10^{-5} × sin ${court(lat)}° = ${nb(f * 1e4, 2)}·10^{-4} s^{-1}. Gradient : 400 / ${court(km * 1000.0)} = ${nb(g * 1e3, 2)}·10^{-3} Pa/m. En divisant par ρ f : ${nb(rep, 1)} m/s.")
    },
    "forces-ro" to Modele("forces", "Nombre de Rossby") { t ->
        val U = t(6.0, 8.0, 10.0, 12.0, 15.0); val L = t(40.0, 80.0, 200.0, 500.0, 1000.0); val f = coriolis(48.0); val rep = U / (f * L * 1000.0)
        Enonce("Vent de ${court(U)} m/s, échelle horizontale de ${court(L)} km, latitude 48° (f = 1,08·10^{-4} s^{-1}). Que vaut le nombre de Rossby ?", "", rep, 2, 0.06,
            listOf(1.0 / rep to "C’est l’inverse : Ro = U / (f L).", rep * 1000.0 to "Convertis les kilomètres en mètres."),
            "Ro = ${court(U)} / (1,08·10^{-4} × ${court(L)}·10^{3}) = ${nb(rep, 2)}. ${if (rep > 0.5) "L’équilibre géostrophique est une mauvaise approximation." else "L’équilibre géostrophique est une bonne approximation."}")
    },
    "couche-w" to Modele("couche", "Vitesse convective") { t ->
        val F = t(0.06, 0.1, 0.15, 0.2, 0.25); val z = t(800.0, 1000.0, 1200.0, 1500.0); val b = (GRAVITE / 295.0) * F * z; val rep = cbrt(b)
        Enonce("Après-midi convective : flux de chaleur cinématique w′θ′ = ${nb(F, 2)} K·m/s, couche mélangée de ${court(z)} m, θ = 295 K. Calcule w_{*} = (g/θ × w′θ′ × z_{i})^{1/3}.", "m/s", rep, 2, 0.05,
            listOf(sqrt(b) to "Tu as pris une racine carrée : l’exposant est 1/3.", b to "Il reste à prendre la racine cubique."),
            "9,81 / 295 × ${nb(F, 2)} × ${court(z)} = ${nb(b, 2)} m^{3}/s^{3}, dont la racine cubique vaut ${nb(rep, 2)} m/s. L’écart type de w atteint environ 0,6 w_{*} au tiers inférieur de la couche, soit ${nb(0.6 * rep, 1)} m/s.")
    },
    "profil-log" to Modele("profil", "Extrapolation logarithmique") { t ->
        val u = t(4.0, 5.0, 6.0, 7.0); val z0 = t(0.01, 0.03, 0.1, 0.3); val z = t(80.0, 100.0, 140.0); val rep = (u * ln(z / z0)) / ln(10.0 / z0)
        Enonce("Régime neutre, z_{0} = ${court(z0)} m, vent de ${court(u)} m/s à 10 m. Quel vent à ${court(z)} m ?", "m/s", rep, 1, 0.03,
            listOf(u * (z / 10.0).pow(1.0 / 7.0) to "C’est la loi de puissance avec α = 1/7. On demande la loi logarithmique.", u * ln(z / 10.0) to "La rugosité intervient au numérateur et au dénominateur."),
            "U = ${court(u)} × ln(${court(z)} / ${court(z0)}) / ln(10 / ${court(z0)}) = ${court(u)} × ${nb(ln(z / z0), 2)} / ${nb(ln(10.0 / z0), 2)} = ${nb(rep, 1)} m/s. Par nuit stable, le vrai vent serait bien plus fort.")
    },
    "profil-alpha" to Modele("profil", "Exposant de cisaillement") { t ->
        val a = t(5.0, 6.0, 7.0, 8.0); val k = t(0.08, 0.14, 0.22, 0.35, 0.45); val b = rond(a * 3.0.pow(k) * 10.0) / 10.0; val rep = ln(b / a) / ln(3.0)
        Enonce("Le lidar donne ${court(a)} m/s à 40 m et ${nb(b, 1)} m/s à 120 m. Que vaut l’exposant α ?", "", rep, 2, 0.06,
            listOf((b / a - 1.0) / 2.0 to "La loi est une puissance, pas une droite : passe par les logarithmes.", 1.0 / rep to "Le rapport est inversé."),
            "α = ln(${nb(b, 1)} / ${court(a)}) / ln(120 / 40) = ${nb(ln(b / a), 3)} / 1,099 = ${nb(rep, 2)}.")
    },
    "profil-L" to Modele("profil", "Longueur d’Obukhov") { t ->
        val u = t(0.15, 0.2, 0.25, 0.3, 0.4); val F = t(-0.03, -0.02, -0.01, 0.05, 0.1); val rep = (-(u.pow(3.0)) * 290.0) / (0.4 * GRAVITE * F)
        Enonce("u_{*} = ${nb(u, 2)} m/s, flux w′θ′_{v} = ${nb(F, 2)} K·m/s, θ_{v} = 290 K, κ = 0,4. Calcule L, avec son signe.", "m", rep, if (abs(rep) < 20) 1 else 0, 0.05,
            listOf(-rep to "Le signe est inversé : L est positif quand le flux est négatif.", rep * 0.4 to "Il manque κ au dénominateur."),
            "L = − ${nb(u, 2)}^{3} × 290 / (0,4 × 9,81 × ${nb(F, 2)}) = ${nb(rep, if (abs(rep) < 20) 1 else 0)} m : régime ${if (rep > 0.0) "stable" else "instable"}.")
    },
    "turb-eps" to Modele("turbulence", "Erreur d’échantillonnage") { t ->
        val s = t(0.8, 1.2, 1.6, 2.0); val ti = t(10.0, 15.0, 20.0, 30.0); val T = t(10.0, 20.0, 30.0); val rep = s * sqrt((2.0 * ti) / (T * 60.0))
        Enonce("σ_{u} = ${nb(s, 1)} m/s, échelle intégrale de ${court(ti)} s, moyenne sur ${court(T)} min. Quelle erreur d’échantillonnage sur la moyenne ?", "m/s", rep, 2, 0.06,
            listOf(s / sqrt(T * 60.0) to "Tu as supposé une valeur indépendante par seconde. Il faut l’échelle intégrale.", s * sqrt((2.0 * ti) / T) to "Convertis la durée en secondes.", rep / sqrt(2.0) to "Il manque le facteur 2 sous la racine."),
            "ε = ${nb(s, 1)} × √(2 × ${court(ti)} / ${court(T * 60.0)}) = ${nb(rep, 2)} m/s.")
    },
    "doppler-v" to Modele("doppler", "Du décalage à la vitesse") { t ->
        val df = t(4.5, 7.2, 10.5, 14.0, 18.6, 23.0); val l = t(1.55, 1.55, 2.02); val rep = (df * l) / 2.0
        Enonce("Un lidar à ${nb(l, 2)} µm mesure un décalage Doppler de ${nb(df, 1)} MHz. Quelle vitesse radiale, en valeur absolue ?", "m/s", rep, 1, 0.03,
            listOf(df * l to "Il manque le facteur 2 : l’écho est décalé à l’aller et au retour."),
            "V = λ Δf / 2 = ${nb(l, 2)}·10^{-6} × ${nb(df, 1)}·10^{6} / 2 = ${nb(rep, 1)} m/s.")
    },
    "volume-h" to Modele("volume", "Hauteur d’une porte") { t ->
        val r = t(200.0, 300.0, 450.0, 600.0, 800.0); val e = t(60.0, 62.0, 75.0); val rep = r * sin(rad(e))
        Enonce("Une porte est centrée à ${court(r)} m du lidar, à ${court(e)}° d’élévation. À quelle hauteur ?", "m", rep, 0, 0.02,
            listOf(r * cos(rad(e)) to "C’est la distance horizontale. La hauteur se projette avec le sinus.", r to "C’est la distance le long du faisceau."),
            "z = ${court(r)} × sin ${court(e)}° = ${nb(rep, 0)} m.")
    },
    "volume-prf" to Modele("volume", "Portée sans ambiguïté") { t ->
        val k = t(8.0, 10.0, 15.0, 20.0, 25.0, 40.0); val rep = 150.0 / k
        Enonce("Le laser tire à ${court(k)} kHz. Quelle est la distance maximale sans ambiguïté ?", "km", rep, 1, 0.03,
            listOf(2.0 * rep to "La lumière fait l’aller et le retour : divise par 2."),
            "R = c / (2 PRF) = 3·10^{8} / (2 × ${court(k)}·10^{3}) = ${nb(rep, 1)} km.")
    },
    "vad-u" to Modele("vad", "Composante en DBS") { t ->
        val u = t(-9.0, -6.0, 5.0, 8.0, 11.0); val w = t(-0.6, 0.4, 0.8); val e = t(60.0, 62.0, 75.0); val c = cos(rad(e)); val s = sin(rad(e)); val E = rond((u * c + w * s) * 100.0) / 100.0; val O = rond((-u * c + w * s) * 100.0) / 100.0; val rep = (E - O) / (2.0 * c)
        Enonce("En DBS à ${court(e)}° d’élévation, le faisceau est donne ${nb(E, 2)} m/s et le faisceau ouest ${nb(O, 2)} m/s (positif en éloignement). Que vaut u ?", "m/s", rep, 1, 0.03,
            listOf((E - O) / 2.0 to "C’est la projection sur le faisceau : divise par cos φ.", (E - O) / c to "Il manque le facteur 2.", -rep to "Le signe est inversé : u est positif vers l’est.", (E + O) / (2.0 * s) to "C’est w. Pour u, prends la différence des faisceaux."),
            "u = (V_{E} − V_{O}) / (2 cos ${court(e)}°) = ${nb(E - O, 2)} / ${nb(2.0 * c, 3)} = ${nb(rep, 1)} m/s. La somme donnerait w.")
    },
    "limites-b" to Modele("limites", "Biais de relief") { t ->
        val h = t(80.0, 100.0, 140.0); val g = t(-9.0, -6.0, -4.0, 5.0); val U = t(7.0, 8.0, 10.0, 12.0); val rep = (h * g * 1e-3 * 100.0) / U
        Enonce("À ${court(h)} m au-dessus d’un relief, ∂w/∂x = ${nb(g, 0)}·10^{-3} s^{-1} le long du vent, qui souffle à ${court(U)} m/s. Quelle erreur relative sur le vent restitué, avec son signe ?", "%", rep, 1, 0.05,
            listOf(-rep to "Le signe est inversé.", rep / 100.0 to "Exprime le résultat en pourcentage.", h * g * 1e-3 to "C’est l’erreur en m/s. Rapporte-la au vent."),
            "h ∂w/∂x = ${nb(h * g * 1e-3, 2)} m/s, soit ${nb(rep, 1)} % de ${court(U)} m/s. L’élévation du faisceau n’intervient pas.")
    },
    "precision-v" to Modele("precision", "Bande de vitesse") { t ->
        val b = t(40.0, 50.0, 60.0, 80.0, 100.0); val rep = bande(b)
        Enonce("Un lidar à 1,55 µm a une bande passante d’échantillonnage de ${court(b)} MHz, centrée sur le vent nul. Quelle est la vitesse radiale maximale sans repliement ?", "m/s", rep, 1, 0.03,
            listOf(2.0 * rep to "La bande se partage entre éloignement et rapprochement : divise encore par 2.", 4.0 * rep to "V_{max} = λ B / 4."),
            "Décalage maximal : ${court(b)} / 2 = ${nb(b / 2.0, 0)} MHz. V = λ Δf / 2 = 1,55 × ${nb(b / 2.0, 0)} / 2 = ${nb(rep, 1)} m/s.")
    },
    "precision-u" to Modele("precision", "Du bruit radial au vent") { t ->
        val s = t(0.1, 0.2, 0.3, 0.5); val N = t(8.0, 12.0, 24.0, 36.0); val e = t(60.0, 70.0, 75.0); val rep = (sqrt(2.0 / N) * s) / cos(rad(e))
        Enonce("VAD à ${court(N)} azimuts, ${court(e)}° d’élévation, bruit de ${nb(s, 1)} m/s par radiale. Quel écart type sur u ?", "m/s", rep, 2, 0.06,
            listOf(sqrt(2.0 / N) * s to "Il reste à diviser par cos φ.", s / sqrt(N) / cos(rad(e)) to "Il manque √2 : chaque azimut n’informe qu’en partie sur u."),
            "σ(u) = √(2 / ${court(N)}) × ${nb(s, 1)} / cos ${court(e)}° = ${nb(rep, 2)} m/s.")
    },
    "install-w" to Modele("installation", "Défaut d’aplomb") { t ->
        val U = t(8.0, 10.0, 12.0, 15.0); val a = t(0.5, 1.0, 1.5, 2.0); val rep = U * sin(rad(a))
        Enonce("Lidar incliné de ${nb(a, 1)}° dans l’axe d’un vent de ${court(U)} m/s, sans vitesse verticale. Quelle vitesse verticale apparente, en valeur absolue ?", "m/s", rep, 2, 0.05,
            listOf(U * cos(rad(a)) to "C’est la part qui reste horizontale. Prends le sinus.", U * a to "Prends le sinus de l’angle."),
            "w = ${court(U)} × sin ${nb(a, 1)}° = ${nb(rep, 2)} m/s. L’erreur sur la vitesse horizontale, elle, est inférieure à 0,1 %.")
    },
    "chaine-k" to Modele("chaine", "Analyse à une variable") { t ->
        val xb = t(6.0, 8.0, 10.0); val dy = t(-3.0, 2.0, 4.0, 5.0); val sb = t(1.5, 2.0, 2.5); val so = t(1.0, 1.5, 2.0); val k = sb * sb / (sb * sb + so * so); val rep = analyser(xb, sb, xb + dy, so).valeur
        Enonce("Ébauche : ${court(xb)} m/s (σ_{b} = ${nb(sb, 1)}). Observation : ${court(xb + dy)} m/s (σ_{o} = ${nb(so, 1)}). Quelle est l’analyse ?", "m/s", rep, 1, 0.015,
            listOf(xb + (sb / (sb + so)) * dy to "Le poids se calcule avec les variances, pas les écarts types.", xb + (1.0 - k) * dy to "Les poids sont intervertis.", xb + dy / 2.0 to "La moyenne simple suppose des erreurs égales."),
            "K = ${nb(sb * sb, 2)} / (${nb(sb * sb, 2)} + ${nb(so * so, 2)}) = ${nb(k, 2)}. Analyse : ${court(xb)} + ${nb(k, 2)} × (${nb(dy, 0)}) = ${nb(rep, 1)} m/s.")
    },
    "jet-t" to Modele("jet", "Heure du maximum") { t ->
        val lat = t(40.0, 45.0, 48.0, 52.0, 55.0); val a = t(110.0, 125.0, 135.0, 150.0); val f = coriolis(lat); val rep = rad(a) / f / 3600.0
        Enonce("À ${court(lat)}° de latitude, l’écart initial au vent d’équilibre doit tourner de ${court(a)}° pour s’aligner avec lui. Combien d’heures après le découplage ?", "h", rep, 1, 0.05,
            listOf((a / 360.0) * 24.0 to "La période d’inertie n’est de 24 h qu’à 30° de latitude.", a / f / 3600.0 to "Convertis l’angle en radians."),
            "Période : 2π / f = ${nb((2.0 * PI) / f / 3600.0, 1)} h. Il en faut ${court(a)} / 360, soit ${nb(rep, 1)} h.")
    },
    "hodo-adv" to Modele("hodo", "Advection thermique") { t ->
        val a = t(8.0, 10.0, 12.0); val b = t(11.0, 14.0, 16.0); val r = t(-35.0, -25.0, -15.0, 15.0, 25.0, 35.0); val k = (coriolis(48.0) * 280.0) / (GRAVITE * 1000.0); val rep = k * a * b * sin(rad(r)) * 3600.0
        Enonce("À 48° N, ${court(a)} m/s à 500 m et ${court(b)} m/s à 1 500 m, avec une rotation de ${court(abs(r))}° vers la ${if (r > 0.0) "droite" else "gauche"} en montant. Quelle advection ? Prends f T / (g Δz) = 3,1·10^{-6} (SI).", "K/h", rep, 2, 0.06,
            listOf(-rep to "Le signe est inversé : à droite en montant, l’advection est chaude, donc positive.", rep / 3600.0 to "C’est en K/s. Multiplie par 3 600."),
            "3,1·10^{-6} × ${court(a)} × ${court(b)} × sin(${nb(r, 0)}°) × 3 600 = ${nb(rep, 2)} K/h : advection ${if (rep > 0.0) "chaude" else "froide"}.")
    },
    "locaux-c" to Modele("locaux", "Vitesse d’un front de brise") { t ->
        val d = t(2.0, 3.0, 4.0, 5.0); val h = t(300.0, 400.0, 600.0, 800.0); val g = (GRAVITE * d) / 295.0; val rep = 0.8 * sqrt(g * h)
        Enonce("De l’air marin plus froid de ${court(d)} K avance sur ${court(h)} m d’épaisseur, avec θ = 295 K. Estime sa vitesse avec c = 0,8 √(g′ h).", "m/s", rep, 1, 0.05,
            listOf(rep / 0.8 to "Il manque le coefficient 0,8.", 0.8 * sqrt(GRAVITE * h) to "Utilise la gravité réduite g′ = g Δθ / θ."),
            "g′ = 9,81 × ${court(d)} / 295 = ${nb(g, 3)} m/s^{2}. c = 0,8 × √(${nb(g, 3)} × ${court(h)}) = ${nb(rep, 1)} m/s, par vent nul. Un vent contraire ralentit le front.")
    },
    "locaux-nh" to Modele("locaux", "Survol ou blocage") { t ->
        val N = t(0.008, 0.01, 0.012, 0.015); val H = t(400.0, 800.0, 1200.0, 2000.0); val U = t(8.0, 10.0, 15.0, 20.0); val rep = (N * H) / U
        Enonce("N = ${court(N)} s^{-1}, relief de ${court(H)} m, vent de ${court(U)} m/s. Que vaut N H / U ?", "", rep, 2, 0.05,
            listOf(1.0 / rep to "Tu as calculé U / (N H), le nombre de Froude."),
            "${court(N)} × ${court(H)} / ${court(U)} = ${nb(rep, 2)} : ${if (rep > 1.1) "blocage ou déferlement probables" else if (rep < 0.6) "l’air passe plutôt par-dessus" else "régime intermédiaire, à surveiller"}.")
    },
    "modele-t" to Modele("modele", "Durée de moyenne") { t ->
        val U = t(4.0, 5.0, 8.0, 10.0, 12.0); val m = t(1.3, 2.5); val k = t(5.0, 7.0); val rep = (m * k * 1000.0) / U / 60.0
        Enonce("Maille de ${nb(m, 1)} km, résolution effective de ${court(k)} mailles, vent de ${court(U)} m/s. Quelle durée de moyenne rend le lidar comparable au modèle ?", "min", rep, 0, 0.08,
            listOf((m * 1000.0) / U / 60.0 to "C’est la durée pour une seule maille. Prends la résolution effective.", rep * 60.0 to "C’est en secondes."),
            "L = ${court(k)} × ${nb(m, 1)} = ${nb(m * k, 1)} km. T = L / U = ${nb((m * k * 1000.0) / U, 0)} s, soit ${nb(rep, 0)} min.")
    },
    "modele-s" to Modele("modele", "Biais et dispersion") { t ->
        val b = t(0.6, 0.9, 1.2); val r = t(1.5, 1.8, 2.2); val rep = sqrt(r * r - b * b)
        Enonce("La prévision a une erreur quadratique moyenne de ${nb(r, 1)} m/s et un biais de ${nb(b, 1)} m/s. Quel écart type d’erreur resterait après correction du biais ?", "m/s", rep, 2, 0.03,
            listOf(r - b to "Ce sont les carrés qui s’additionnent, pas les valeurs."),
            "σ² = ${nb(r, 1)}² − ${nb(b, 1)}², donc σ = ${nb(rep, 2)} m/s. Corriger le biais ne fait gagner que ${nb(100.0 * (1.0 - rep / r), 0)} %.")
    },
)
