package fr.girouette.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.ExperimentalTextApi
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.LineBreak
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import fr.girouette.R

/** `s1`, `s2` : séries des figures. `h0` à `h1` : dégradé d'un champ de vitesse. */
class Couleurs(
    val nuit: Boolean, val fond: Color, val encre: Color, val doux: Color, val creux: Color, val trait: Color, val plein: Color, val surPlein: Color,
    val accent: Color, val juste: Color, val vues: Color, val s1: Color, val s2: Color, val neutre: Color, val h0: Color, val h1: Color,
)
val MER = Color(0xFF102F31)
/** Le fond sombre propre à chaque sujet. */
fun teinteDe(sujet: String) = when (sujet) { "vent" -> MER; "epoques" -> Color(0xFF3A221D); "anglais" -> Color(0xFF1D2A47); else -> Color(0xFF26302E) }
val BON = Color(0xFF1B6B4B)
val MAUVAIS = Color(0xFFA5351A)
private val JOUR = Couleurs(
    false, Color.White, Color(0xFF13211F), Color(0xFF55645F), Color(0xFFEEF2EF), Color(0xFFCBD5CF), Color(0xFF12383A), Color.White,
    Color(0xFFB23A1C), Color(0xFF1B6B4B), Color(0xFF8FA59C), Color(0xFFB23A1C), Color(0xFF1F6F9C), Color(0xFFE6E9E6), Color(0xFFE3ECEB), Color(0xFF12484D),
)
private val NUIT = Couleurs(
    true, Color(0xFF0C1817), Color(0xFFE6ECE8), Color(0xFF9DB0A9), Color(0xFF152523), Color(0xFF2D403C), Color(0xFFDCE8E2), Color(0xFF0C1817),
    Color(0xFFF08A68), Color(0xFF7CCDA3), Color(0xFF5D7A71), Color(0xFFE0714F), Color(0xFF3F93C9), Color(0xFF3A4542), Color(0xFF1B3436), Color(0xFFA5D3D4),
)
val LocalCouleurs = staticCompositionLocalOf { JOUR }

@OptIn(ExperimentalTextApi::class)
private fun sans(poids: FontWeight, italique: Boolean = false) = Font(if (italique) R.font.instrument_sans_italique else R.font.instrument_sans, poids, if (italique) FontStyle.Italic else FontStyle.Normal, variationSettings = FontVariation.Settings(FontVariation.weight(poids.weight)))
@OptIn(ExperimentalTextApi::class)
private fun serif(poids: FontWeight, taille: Float, italique: Boolean = false) = Font(if (italique) R.font.newsreader_italique else R.font.newsreader, poids, if (italique) FontStyle.Italic else FontStyle.Normal, variationSettings = FontVariation.Settings(FontVariation.weight(poids.weight), FontVariation.Setting("opsz", taille)))

val Sans = FontFamily(sans(FontWeight.Normal), sans(FontWeight.Medium), sans(FontWeight.SemiBold), sans(FontWeight.Normal, true), sans(FontWeight.SemiBold, true))
/** Titres (grande taille optique) et texte courant à empattements. */
val Titrage = FontFamily(serif(FontWeight.Medium, 48f))
val Serif = FontFamily(serif(FontWeight.Normal, 22f), serif(FontWeight.Medium, 22f), serif(FontWeight.Normal, 18f, true))

object Styles {
    private val base = TextStyle(fontFamily = Sans, fontSize = 16.sp, lineHeight = 24.sp)
    val corps = base
    val lecture = base.copy(fontSize = 17.sp, lineHeight = 27.sp, lineBreak = LineBreak.Paragraph)
    val petit = base.copy(fontSize = 14.sp, lineHeight = 20.sp)
    val moyen = base.copy(fontSize = 15.sp, lineHeight = 22.sp)
    val fort = base.copy(fontWeight = FontWeight.SemiBold)
    val bouton = base.copy(fontWeight = FontWeight.Medium, lineHeight = 21.sp)
    val h1 = TextStyle(fontFamily = Titrage, fontWeight = FontWeight.Medium, fontSize = 38.sp, lineHeight = 42.sp, letterSpacing = (-0.01).em, lineBreak = LineBreak.Heading)
    val h2 = h1.copy(fontSize = 27.sp, lineHeight = 31.sp)
    val h3 = base.copy(fontWeight = FontWeight.SemiBold, fontSize = 18.sp, lineHeight = 25.sp)
    val rang = TextStyle(fontFamily = Serif, fontWeight = FontWeight.Medium, fontSize = 22.sp, lineHeight = 27.sp)
    val formule = TextStyle(fontFamily = Serif, fontSize = 22.sp, lineHeight = 34.sp)
}

@Composable
fun GirouetteTheme(nuit: Boolean = isSystemInDarkTheme(), contenu: @Composable () -> Unit) {
    val c = if (nuit) NUIT else JOUR
    val schema = (if (nuit) darkColorScheme() else lightColorScheme()).copy(primary = c.accent, onPrimary = c.fond, background = c.fond, onBackground = c.encre, surface = c.fond, onSurface = c.encre, outline = c.trait)
    CompositionLocalProvider(LocalCouleurs provides c) { MaterialTheme(colorScheme = schema, content = contenu) }
}
