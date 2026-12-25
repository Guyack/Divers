package fr.girouette

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

/** Une fiche. `an` : événement daté, la réponse est la date. `ex` : phrase anglaise, mot à trouver entre accolades. */
@Serializable
data class Fiche(
    val id: String,
    val th: String = "libre",
    val t: String = "",
    val s: String = "",
    val x: String = "",
    val faux: List<String>? = null,
    val an: Int? = null,
    val env: Boolean = false,
    val ex: String? = null,
    val aussi: List<String> = emptyList(),
    val force: Int? = null,
    val base: Boolean = false,
    val perso: Boolean = false,
    /** Thématique ; vide pour « Mes sujets » et les fiches personnelles non classées. */
    val tq: String = "",
    val maj: Long = 0,
    val efface: Boolean = false,
)

@Serializable data class Theme(val id: String, val nom: String, val court: String)
@Serializable data class Beaufort(val nom: String, val vitesse: String, val noeuds: String, val vagues: Double, val terre: String, val mer: String)
/** Subdivision d'un cours : ses dossiers, ses fiches, ses exercices. */
@Serializable data class Thematique(val id: String, val nom: String, val but: String, val cours: String)
@Serializable data class Periode(val nom: String, val debut: Int, val fin: Int)

/** Bloc de texte d'un dossier. t : h titre, p paragraphe, l liste, eq formule, fig figure, tab tableau. */
@Serializable
data class Bloc(
    val t: String,
    val texte: String = "",
    val legende: String = "",
    val nom: String = "",
    val debut: Int = 0,
    val fin: Int = 0,
    val periodes: List<Periode> = emptyList(),
    val tetes: List<String> = emptyList(),
    val lignes: List<List<String>> = emptyList(),
)

@Serializable data class Source(val texte: String, val url: String? = null)
@Serializable data class Dossier(val id: String, val tq: String, val titre: String, val but: String, val corps: List<Bloc>, val retenir: List<String>, val sources: List<Source>)
@Serializable data class Question(val id: String, val cours: String, val s: String, val t: String, val faux: List<String>, val x: String)
@Serializable data class Option(val texte: String, val juste: Boolean, val note: String)
@Serializable data class Etape(val q: String, val options: List<Option>)
@Serializable data class Cas(val id: String, val titre: String, val but: String, val dossiers: List<String>, val contexte: String, val fig: String, val etapes: List<Etape>, val bilan: String)

@Serializable
data class Contenu(
    val themes: List<Theme>,
    val beaufort: List<Beaufort>,
    val fiches: List<Fiche>,
    val thematiques: List<Thematique>,
    val dossiers: List<Dossier>,
    val questions: List<Question>,
    val cas: List<Cas>,
) {
    private val parId by lazy { fiches.associateBy { it.id } }
    private val tqParId by lazy { thematiques.associateBy { it.id } }
    fun fiche(id: String) = parId.getValue(id)
    fun dossier(id: String) = dossiers.first { it.id == id }
    fun thematique(id: String) = tqParId[id]
    fun thematiquesDe(cours: String) = thematiques.filter { it.cours == cours }
    fun coursDe(d: Dossier) = tqParId.getValue(d.tq).cours
    fun dossiersDuTheme(tq: String) = dossiers.filter { it.tq == tq }
    fun casDuTheme(tq: String) = cas.filter { c -> c.dossiers.any { dossier(it).tq == tq } }
    fun calculsDuTheme(tq: String) = CALCULS.filterValues { dossier(it.cours).tq == tq }.keys.toList()
    fun dossiersDe(cours: String) = dossiers.filter { coursDe(it) == cours }
    fun questionsDe(dossier: String) = questions.filter { it.cours == dossier }

    companion object {
        val json = Json { ignoreUnknownKeys = true; coerceInputValues = true }
        fun lire(texte: String) = json.decodeFromString<Contenu>(texte)
    }
}

/** Un sujet, choisi à l'ouverture de l'app. `nom` : à l'entrée ; `titre` : une fois dedans ; `cours` : en tête de ses thématiques. */
class Sujet(val id: String, val nom: String, val titre: String, val phrase: String, val cours: String? = null)
val SUJETS = listOf(
    Sujet("vent", "Vent", "Girouette", "Le vent, le lidar et la prévision", "Le vent, du terrain au modèle"),
    Sujet("epoques", "Histoire", "Histoire", "Les grandes époques et leurs débats", "Les époques en débat"),
    Sujet("anglais", "Anglais", "Anglais", "Le vocabulaire et les tournures du travail", "L’anglais au travail"),
    Sujet("libre", "Mes sujets", "Mes sujets", "Tes propres fiches"),
)
fun sujet(id: String) = SUJETS.first { it.id == id }
/** Les sujets qui ont des dossiers et des thématiques. */
val COURS = SUJETS.filter { it.cours != null }
