package fr.girouette

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue

/** Ce que l'interface connaît : les contenus, les progrès, et ce qu'il est utile de faire aujourd'hui. */
class Etat(val contenu: Contenu, val depot: Depot) {
    /** Lit une phrase anglaise à voix haute, ou null si le téléphone n'a pas de voix anglaise. */
    var voix by mutableStateOf<((String) -> Unit)?>(null)

    private val mem get() = depot.progres.mem
    val toutes get() = contenu.fiches + depot.fiches
    /** Le vocabulaire élémentaire du vent reste consultable, mais n'est plus demandé. */
    val posables get() = toutes.filter { !it.base }
    fun posablesDe(sujet: String) = if (sujet == "tout") posables else posables.filter { it.th == sujet || it.tq == sujet }
    fun fiche(id: String) = toutes.firstOrNull { it.id == id }

    fun vues(dossier: String) = contenu.questionsDe(dossier).count { it.id in mem }
    fun fini(dossier: String) = vues(dossier) == contenu.questionsDe(dossier).size
    fun etat(d: Dossier) = if (fini(d.id)) "Fait" else if (vues(d.id) > 0) "${vues(d.id)} sur ${contenu.questionsDe(d.id).size}" else ""
    fun casFait(id: String) = "cas-$id" in mem
    fun calculsVus() = CALCULS.keys.count { "calc-$it" in mem }
    fun avance(cours: String): String {
        val l = contenu.dossiersDe(cours); val n = contenu.cas.count { casFait(it.id) }
        return "${pluriel(l.count { fini(it.id) }, "dossier")} sur ${l.size}" + if (cours == "vent") ", $n ${if (n > 1) "études" else "étude"} de cas sur ${contenu.cas.size}" else ""
    }
    fun prochainDossier(cours: String) = contenu.dossiersDe(cours).firstOrNull { !fini(it.id) }
    /** Le sujet d'une thématique, ou le sujet lui-même. */
    fun coursDe(sujet: String) = contenu.thematique(sujet)?.cours ?: sujet
    /** Ce qu'il faut revoir aujourd'hui dans un sujet ou une thématique. */
    fun dues(sujet: String, auj: Long = jour()) = elements(sujet).filter { id -> mem[id]?.let { it.du <= auj } == true }
    /** Questions de contrôle et fiches d'un sujet ou d'une thématique. */
    private fun elements(sujet: String) = contenu.dossiers.filter { it.tq == sujet || contenu.coursDe(it) == sujet }.flatMap { d -> contenu.questionsDe(d.id).map { it.id } } + posablesDe(sujet).map { it.id }
    /** Énoncés à proposer : à revoir, puis jamais vus, puis les moins sus. */
    fun calculsDuJour(tq: String? = null) = melanger(if (tq == null) CALCULS.keys.toList() else contenu.calculsDuTheme(tq)).sortedBy { k -> val m = mem["calc-$k"]; if (m == null) 1 else if (m.du <= jour()) 0 else 2 + m.n }.take(3)

    /** Les exercices d'un sujet, dans l'ordre du jour. */
    fun programmeDe(cours: String) = exercicesDe(cours).toSet().let { l -> programme(jour()).filter { it in l } }
    fun prochainExercice(cours: String): String? { val p = programmeDe(cours); return p.firstOrNull { !depot.fait(it, cours) } ?: p.randomOrNull() }

    class Acquis(val acquises: Int, val vues: Int, val total: Int)
    fun acquis(sujet: String): Acquis { val ids = elements(sujet); return Acquis(ids.count { (mem[it]?.n ?: 0) >= ACQUIS }, ids.count { it in mem }, ids.size) }
    /** Les exercices qu'un sujet ou une thématique a assez de fiches pour alimenter. */
    fun exercicesDe(sujet: String): List<String> {
        val l = posablesDe(sujet)
        return listOfNotNull(
            "souffle".takeIf { sujet == "observer" || sujet == "vent" }, "isobares".takeIf { sujet in listOf("observer", "equilibres", "vent") },
            "mot".takeIf { l.count(::composable) >= 6 }, "frise".takeIf { l.count { it.an != null } >= 8 },
            "paires".takeIf { paires(l, emptyMap(), 0).size >= 4 }, "rafale".takeIf { l.size >= if (sujet == "libre") 4 else 8 },
        )
    }

    class Etape(val nom: String, val texte: String, val route: String, val fait: Boolean)
    /** Le programme du jour d'un sujet : revoir ce qui est dû, lire, calculer, s'exercer. */
    fun plan(cours: String): List<Etape> {
        val du = dues(cours).size; val d = prochainDossier(cours); val j = prochainExercice(cours); fun fait(t: String) = depot.fait(t, cours)
        return listOfNotNull(
            if (du > 0 || fait("revision")) Etape("Révision", if (du > 0) "${pluriel(du, "question")} à revoir" else "Tout est revu", "revision-$cours", du == 0) else null,
            d?.let { Etape(it.titre, "Dossier : ${contenu.thematique(it.tq)!!.nom}", "dossier-${it.id}", fait("lecture")) },
            if (cours == "vent") Etape("Applications numériques", "Trois calculs sur le vent et le lidar", "calculs", fait("calculs")) else null,
            j?.let { Etape(EXERCICES.getValue(it).nom, "Exercice. ${EXERCICES.getValue(it).but}", "jeu-$it-$cours", programmeDe(cours).any(::fait)) },
        )
    }
    /** Vrai tant que rien n'a été travaillé dans ce sujet. */
    fun debut(cours: String) = elements(cours).none { it in mem }
    fun resume(cours: String): String {
        val total = elements(cours).size; val du = dues(cours).size; val n = plan(cours).count { !it.fait }
        return when {
            debut(cours) -> if (cours == "libre" && total > 0) pluriel(total, "fiche") else sujet(cours).phrase
            du > 0 -> "${pluriel(du, "question")} à revoir"
            n > 0 -> "${pluriel(n, "étape")} aujourd’hui"
            else -> "Programme du jour terminé"
        }
    }
    fun serie() = serie(depot.progres.jours.keys, jour())
}

/** `sujet` : l'exercice se fait sur un sujet au choix. */
class Exercice(val nom: String, val but: String, val sujet: Boolean = false)
val EXERCICES = mapOf(
    "souffle" to Exercice("État de la mer", "Estimer la force du vent à vue"),
    "isobares" to Exercice("Isobares", "Lire une carte et ses symboles"),
    "mot" to Exercice("Mot juste", "Retrouver le mot anglais dans sa phrase", true),
    "frise" to Exercice("Chronologie", "Situer sept événements les uns par rapport aux autres", true),
    "paires" to Exercice("Correspondances", "Associer termes et définitions, avec des intrus", true),
    "rafale" to Exercice("Rafale", "Répondre juste, en 60 secondes", true),
)
