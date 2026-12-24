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
    /** Dossier conseillé : le vent deux jours sur trois, puis l'histoire et l'anglais. */
    fun prochainDossier(cours: String? = null, auj: Long = jour()): Dossier? {
        val ordre = if (cours != null) listOf(cours) else if (auj % 3 < 2) listOf("vent", "epoques", "anglais") else if (auj % 6 == 2L) listOf("epoques", "anglais", "vent") else listOf("anglais", "epoques", "vent")
        return ordre.firstNotNullOfOrNull { c -> contenu.dossiersDe(c).firstOrNull { !fini(it.id) } }
    }
    /** Identifiants des questions de cours et des fiches à revoir aujourd'hui. */
    fun dues(tq: String? = null, auj: Long = jour()) = (if (tq == null) contenu.questions.map { it.id } + posables.map { it.id } else elements(tq)).filter { id -> mem[id]?.let { it.du <= auj } == true }
    /** Questions de contrôle et fiches d'une thématique. */
    private fun elements(tq: String) = contenu.dossiersDuTheme(tq).flatMap { d -> contenu.questionsDe(d.id).map { it.id } } + posablesDe(tq).map { it.id }
    /** Énoncés à proposer : à revoir, puis jamais vus, puis les moins sus. */
    fun calculsDuJour(tq: String? = null) = melanger(if (tq == null) CALCULS.keys.toList() else contenu.calculsDuTheme(tq)).sortedBy { k -> val m = mem["calc-$k"]; if (m == null) 1 else if (m.du <= jour()) 0 else 2 + m.n }.take(3)

    fun exercicesFaits() = depot.faitLe(jour()).filter { it in JEUX }
    fun prochainExercice(): String { val faits = exercicesFaits(); val p = programme(jour()); return p.firstOrNull { it !in faits } ?: p[faits.size % p.size] }

    class Acquis(val acquises: Int, val vues: Int, val total: Int)
    fun acquis(theme: String): Acquis {
        val ids = posables.filter { it.th == theme }.map { it.id } + if (COURS.any { it.first == theme }) contenu.dossiersDe(theme).flatMap { d -> contenu.questionsDe(d.id).map { it.id } } else emptyList()
        return acquis(ids)
    }
    fun acquisDuTheme(tq: String) = acquis(elements(tq))
    private fun acquis(ids: List<String>): Acquis {
        return Acquis(ids.count { (mem[it]?.n ?: 0) >= ACQUIS }, ids.count { it in mem }, ids.size)
    }

    /** Les exercices qu'une thématique, ou « Mes sujets », a assez de fiches pour alimenter. */
    fun exercicesDe(sujet: String): List<String> {
        val l = posablesDe(sujet)
        return listOfNotNull(
            "souffle".takeIf { sujet == "observer" }, "isobares".takeIf { sujet == "observer" || sujet == "equilibres" },
            "mot".takeIf { l.count(::composable) >= 6 }, "frise".takeIf { l.count { it.an != null } >= 8 },
            "paires".takeIf { paires(l, emptyMap(), 0).size >= 4 }, "rafale".takeIf { l.size >= if (sujet == "libre") 4 else 8 },
        )
    }

    class Etape(val nom: String, val texte: String, val route: String, val fait: Boolean)
    /** Le programme du jour : revoir ce qui est dû, lire, calculer, s'exercer. */
    fun plan(): List<Etape> {
        val faits = depot.faitLe(jour()); val du = dues().size; val d = prochainDossier(); val j = prochainExercice()
        return listOfNotNull(
            if (du > 0 || "revision" in faits) Etape("Révision", if (du > 0) "${pluriel(du, "question")} à revoir" else "Tout est revu", "revision", du == 0) else null,
            d?.let { Etape(it.titre, "Dossier : ${contenu.thematique(it.tq)!!.nom}", "dossier-${it.id}", "lecture" in faits) },
            Etape("Applications numériques", "Trois calculs sur le vent et le lidar", "calculs", "calculs" in faits),
            Etape(EXERCICES.getValue(j).nom, "Exercice. ${EXERCICES.getValue(j).but}", "jeu-$j-tout", exercicesFaits().isNotEmpty()),
        )
    }
    val debut get() = depot.progres.jours.isEmpty()
    fun resume(): String {
        if (debut) return "Le vent, l’anglais, l’histoire."
        val s = serie(depot.progres.jours.keys, jour()); val n = plan().count { !it.fait }
        return listOfNotNull(if (s > 1) "$s jours de suite" else null, if (n > 0) "${pluriel(n, "étape")} aujourd’hui" else "programme du jour terminé").joinToString(", ").replaceFirstChar { it.uppercase() }
    }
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
