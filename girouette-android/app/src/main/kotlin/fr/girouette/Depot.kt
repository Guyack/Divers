package fr.girouette

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString

/** jours : numéro du jour → identifiant de l'activité → son type. Deux téléphones peuvent donc s'additionner. */
@Serializable
data class Progres(
    val mem: Map<String, Memoire> = emptyMap(),
    val jours: Map<Long, Map<String, String>> = emptyMap(),
    val records: Map<String, Int> = emptyMap(),
)
@Serializable data class Sauvegarde(val progres: Progres = Progres(), val fiches: List<Fiche> = emptyList())

private fun <T> plusRecent(b: T, a: T?, maj: (T) -> Long): Boolean = a == null || maj(b) > maj(a) || (maj(b) == maj(a) && b.toString() > a.toString())

/** Garde l'élément le plus récent : l'ordre d'arrivée ne change pas le résultat. */
fun fusionner(a: Progres, b: Progres) = Progres(
    mem = a.mem + b.mem.filter { (id, m) -> plusRecent(m, a.mem[id]) { it.maj } },
    jours = (a.jours.keys + b.jours.keys).associateWith { a.jours[it].orEmpty() + b.jours[it].orEmpty() },
    records = (a.records.keys + b.records.keys).associateWith { maxOf(a.records[it] ?: 0, b.records[it] ?: 0) },
)

fun nettoyer(f: Fiche) = Fiche(
    id = f.id, th = if (f.th in listOf("vent", "anglais", "epoques")) f.th else "libre", t = f.t.trim().take(80), s = f.s.trim().take(160), x = f.x.trim().take(400),
    an = f.an, perso = true, maj = f.maj, efface = f.efface, tq = if (f.th == "libre") "" else f.tq.take(20),
)

/** Ces exercices n'existent que dans un sujet : le record garde le nom qu'il a dans la version web. */
private val JEUX_D_UN_SUJET = setOf("souffle", "isobares", "mot", "frise")
/** Un record par exercice et par sujet : une thématique étroite ne se compare pas à l'ensemble. */
fun cleRecord(jeu: String, sujet: String) = if (sujet == "tout" || jeu in JEUX_D_UN_SUJET && COURS.any { it.id == sujet }) jeu else "$jeu.$sujet"

/** Progrès et fiches personnelles, enregistrés dans un fichier privé de l'app. Même format que la version web. */
class Depot(lire: () -> String?, private val ecrire: (String) -> Unit) {
    var progres by mutableStateOf(Progres()); private set
    private var perso by mutableStateOf(emptyMap<String, Fiche>())
    val fiches get() = perso.values.filter { !it.efface }.sortedByDescending { it.maj }

    init {
        runCatching { lire()?.let { Contenu.json.decodeFromString<Sauvegarde>(it) } }.getOrNull()?.let { s ->
            progres = s.progres; perso = s.fiches.map(::nettoyer).associateBy { it.id }
        }
    }

    private fun cle() = System.currentTimeMillis().toString(36) + (0..<46656).random().toString(36).padStart(3, '0')
    private fun sauver() = ecrire(exporter())
    fun exporter() = Contenu.json.encodeToString(Sauvegarde(progres, perso.values.toList()))

    fun noter(id: String, juste: Boolean) { progres = progres.copy(mem = progres.mem + (id to noter(progres.mem[id], juste, jour()))); sauver() }
    private fun ajouterJour(type: String) { val d = jour(); progres = progres.copy(jours = progres.jours + (d to progres.jours[d].orEmpty() + (cle() to type))) }
    /** Enregistre un exercice fini. Renvoie vrai si le score est un record. */
    fun partie(jeu: String, score: Int, sujet: String = "tout", cours: String = sujet): Boolean {
        val cle = cleRecord(jeu, sujet); val record = score > (progres.records[cle] ?: 0)
        ajouterJour("$jeu.$cours"); if (record) progres = progres.copy(records = progres.records + (cle to score))
        sauver(); return record
    }
    /** Note une activité du jour qui n'est pas un exercice : lecture, revision, calculs. Chaque sujet a son programme. */
    fun marquer(type: String, cours: String) { val t = "$type.$cours"; if (t !in faitLe(jour())) { ajouterJour(t); sauver() } }
    fun fait(type: String, cours: String, d: Long = jour()) = "$type.$cours" in faitLe(d)
    fun faitLe(d: Long): Collection<String> = progres.jours[d]?.values.orEmpty()

    fun mettre(f: Fiche): Fiche { val n = nettoyer(f.copy(id = f.id.ifEmpty { "f-" + cle() }, maj = System.currentTimeMillis())); perso = perso + (n.id to n); sauver(); return n }
    fun retirer(id: String) { perso[id]?.let { mettre(it.copy(efface = true)) } }

    /** Ajoute les progrès copiés depuis la version web ou un autre téléphone. Renvoie faux si le texte n'est pas lisible. */
    fun importer(texte: String): Boolean {
        val s = runCatching { Contenu.json.decodeFromString<Sauvegarde>(texte.trim()) }.getOrNull() ?: return false
        if (s.progres == Progres() && s.fiches.isEmpty()) return false
        progres = fusionner(progres, s.progres)
        perso = perso + s.fiches.filter { it.id.matches(Regex("^f-[\\w-]{1,60}$")) }.map(::nettoyer).filter { plusRecent(it, perso[it.id]) { f -> f.maj } }.associateBy { it.id }
        sauver(); return true
    }
}
