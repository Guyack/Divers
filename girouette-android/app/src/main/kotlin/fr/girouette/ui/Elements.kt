package fr.girouette.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Slider
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.intl.LocaleList
import androidx.compose.ui.text.style.BaselineShift
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import fr.girouette.insecable
import kotlin.math.roundToInt

val MARGE = 20.dp
val LARGEUR = 680.dp
private val COIN = RoundedCornerShape(3.dp)

private val MARQUES = Regex("[_^]\\{[^}]*\\}|\\*[^*]+\\*")
/** Android coupe volontiers une ligne après « / » ou avant « = » : on l'en empêche dans les unités et les égalités courtes. */
private val BARRE = Regex("(?<=[^\\s/])/(?=[^\\s/])"); private val EGAL = Regex("(?<=(?:^|\\s)\\S{1,6}) (?=[=≈])"); private val HEURE = Regex("(?<=\\d[ \u00a0]h) (?=\\d)")
private fun lier(t: String) = insecable(t).replace(BARRE, "/\u2060").replace(EGAL, "\u00a0").replace(HEURE, "\u00a0")
/** « V_{r} » et « s^{-1} » deviennent de vrais indices et exposants, « *shear* » une citation en anglais. */
fun riche(brut: String): AnnotatedString = buildAnnotatedString {
    val t = lier(brut); var i = 0
    for (m in MARQUES.findAll(t)) {
        append(t.substring(i, m.range.first)); i = m.range.last + 1
        val dedans = m.value
        if (dedans[0] == '*') withStyle(SpanStyle(fontStyle = FontStyle.Italic, localeList = LocaleList("en"))) { append(dedans.trim('*')) }
        else withStyle(SpanStyle(fontSize = 0.72.em, baselineShift = BaselineShift(if (dedans[0] == '_') -0.22f else 0.42f))) { append(dedans.substring(2, dedans.length - 1).replace('-', '−')) }
    }
    append(t.substring(i))
}

@Composable
fun Texte(t: String, style: TextStyle = Styles.corps, couleur: Color = LocalCouleurs.current.encre, modifier: Modifier = Modifier, align: TextAlign? = null) = Text(riche(t), modifier, couleur, style = style, textAlign = align)
@Composable
fun Texte(t: AnnotatedString, style: TextStyle = Styles.corps, couleur: Color = LocalCouleurs.current.encre, modifier: Modifier = Modifier) = Text(t, modifier, couleur, style = style)
@Composable
fun Doux(t: String, style: TextStyle = Styles.corps, modifier: Modifier = Modifier) = Texte(t, style, LocalCouleurs.current.doux, modifier)
@Composable
fun Titre(t: String, style: TextStyle = Styles.h2, modifier: Modifier = Modifier, couleur: Color = LocalCouleurs.current.encre) = Texte(t, style, couleur, modifier.semantics { heading() })

@Composable
fun Filet(couleur: Color = LocalCouleurs.current.trait, epaisseur: Dp = 1.dp, modifier: Modifier = Modifier) = Box(modifier.fillMaxWidth().height(epaisseur).background(couleur))

/** Un résultat annoncé par TalkBack quand il change. */
fun Modifier.annonce() = semantics { liveRegion = LiveRegionMode.Polite }

@Composable
fun Bouton(texte: String, modifier: Modifier = Modifier, principal: Boolean = false, actif: Boolean = true, discret: Boolean = false, centre: Boolean = true, fond: Color? = null, encre: Color? = null, clic: () -> Unit) {
    val c = LocalCouleurs.current
    val f = fond ?: if (principal) c.plein else if (discret) Color.Transparent else c.fond
    Box(
        modifier.clip(COIN).background(f).then(if (discret) Modifier else Modifier.border(BorderStroke(1.dp, fond ?: if (principal) c.plein else c.trait), COIN))
            .clickable(enabled = actif, role = Role.Button, onClick = clic).defaultMinSize(minHeight = 52.dp).padding(horizontal = 16.dp, vertical = 11.dp),
        contentAlignment = if (centre) Alignment.Center else Alignment.CenterStart,
    ) { Texte(texte, if (principal) Styles.bouton.copy(fontWeight = FontWeight.SemiBold) else Styles.bouton, encre ?: if (principal) c.surPlein else c.encre, align = if (centre) TextAlign.Center else TextAlign.Start) }
}
@Composable
fun BoutonLarge(texte: String, modifier: Modifier = Modifier, principal: Boolean = true, clic: () -> Unit) = Bouton(texte, modifier.fillMaxWidth(), principal, clic = clic)

/** Lien discret « ← Retour ». */
@Composable
fun Retour(texte: String = "Retour", clic: () -> Unit) = Box(Modifier.clickable(role = Role.Button, onClick = clic).heightIn(min = 48.dp).padding(end = 16.dp), Alignment.CenterStart) { Doux("←  $texte") }

/** Un choix parmi plusieurs, souligné. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun <T> Puces(options: List<Pair<T, String>>, choisi: T, modifier: Modifier = Modifier, change: (T) -> Unit) {
    val c = LocalCouleurs.current
    FlowRow(modifier, horizontalArrangement = Arrangement.spacedBy(20.dp)) {
        for ((k, nom) in options) {
            val a = k == choisi
            Box(Modifier.selectable(a, role = Role.Tab) { change(k) }.heightIn(min = 48.dp).drawBehind { if (a) drawLine(c.accent, Offset(0f, size.height - 1.dp.toPx()), Offset(size.width, size.height - 1.dp.toPx()), 2.dp.toPx()) }, Alignment.Center) {
                Texte(nom, Styles.bouton.copy(fontWeight = if (a) FontWeight.SemiBold else FontWeight.Medium), if (a) c.encre else c.doux)
            }
        }
    }
}

/** Ligne d'une liste : titre, état à droite, description dessous. */
@Composable
fun Rang(titre: String, texte: String, etat: String = "", fait: Boolean = false, premier: Boolean = false, filet: Boolean = true, clic: () -> Unit) {
    val c = LocalCouleurs.current
    Column(Modifier.fillMaxWidth().clickable(role = Role.Button, onClick = clic)) {
        if (filet) Filet()
        Column(Modifier.padding(vertical = 14.dp), Arrangement.spacedBy(2.dp)) {
            Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(16.dp)) {
                Box(Modifier.weight(1f).alignByBaseline()) {
                    // Souligné à la largeur du mot : l'étape à faire maintenant.
                    Texte(titre, Styles.rang, modifier = Modifier.drawBehind { if (premier) drawLine(c.accent, Offset(0f, size.height), Offset(size.width, size.height), 2.dp.toPx()) })
                }
                if (etat.isNotEmpty()) Texte(etat, Styles.petit.copy(fontWeight = if (fait) FontWeight.SemiBold else FontWeight.Normal), if (fait) c.juste else c.doux, Modifier.alignByBaseline())
            }
            Doux(texte, modifier = Modifier.padding(top = if (premier) 3.dp else 0.dp))
        }
    }
}

/** Barre de progression fine ; `vues` est la part déjà vue, `part` la part acquise. */
@Composable
fun Barre(part: Float, vues: Float = 0f, modifier: Modifier = Modifier) {
    val c = LocalCouleurs.current
    Box(modifier.fillMaxWidth().height(3.dp).drawBehind {
        drawRect(c.trait); drawRect(c.vues, size = size.copy(width = size.width * vues.coerceIn(0f, 1f))); drawRect(c.encre, size = size.copy(width = size.width * part.coerceIn(0f, 1f)))
    })
}

/** Correction : un filet, un verdict, une explication. */
@Composable
fun Correction(ok: Boolean, titre: String, filet: Boolean = true, contenu: @Composable ColumnScope.() -> Unit) {
    val c = LocalCouleurs.current
    Column(Modifier.fillMaxWidth().annonce()) {
        if (filet) { Filet(c.encre); Spacer(Modifier.height(12.dp)) }
        Texte(titre, Styles.fort, if (ok) c.juste else c.accent); Spacer(Modifier.height(4.dp)); contenu()
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun Curseur(rang: Int, dernier: Int, nom: String, valeur: String, modifier: Modifier = Modifier, change: (Int) -> Unit) {
    val c = LocalCouleurs.current; val source = remember { MutableInteractionSource() }
    Slider(
        value = rang.toFloat(), onValueChange = { change(it.roundToInt()) }, valueRange = 0f..dernier.toFloat(), steps = (dernier - 1).coerceAtLeast(0), interactionSource = source,
        modifier = modifier.fillMaxWidth().semantics { contentDescription = nom; stateDescription = valeur },
        thumb = { Box(Modifier.size(26.dp).background(c.accent, CircleShape).padding(1.dp).border(3.dp, c.fond, CircleShape)) },
        track = { Box(Modifier.fillMaxWidth().height(2.dp).background(c.encre)) },
    )
}

@Composable
fun Champ(valeur: String, change: (String) -> Unit, modifier: Modifier = Modifier, indice: String = "", lignes: Int = 1, style: TextStyle = Styles.corps, actif: Boolean = true, clavier: KeyboardOptions = KeyboardOptions.Default, valider: (() -> Unit)? = null) {
    val c = LocalCouleurs.current
    BasicTextField(
        valeur, change, modifier.fillMaxWidth(), enabled = actif, textStyle = style.copy(color = if (actif) c.encre else c.doux), singleLine = lignes == 1, minLines = lignes, cursorBrush = SolidColor(c.accent),
        keyboardOptions = clavier, keyboardActions = KeyboardActions(onDone = { valider?.invoke() }, onSearch = { valider?.invoke() }),
        decorationBox = { dedans ->
            Box(Modifier.border(1.dp, if (c.nuit) Color(0xFF5D726B) else Color(0xFF8A9992), COIN).heightIn(min = 52.dp).padding(horizontal = 12.dp, vertical = 13.dp), if (lignes == 1) Alignment.CenterStart else Alignment.TopStart) {
                if (valeur.isEmpty() && indice.isNotEmpty()) Doux(indice, style)
                dedans()
            }
        },
    )
}

/** Colonne de lecture centrée, avec les marges de page. */
@Composable
fun Page(modifier: Modifier = Modifier, contenu: @Composable ColumnScope.() -> Unit) = Box(modifier.fillMaxWidth(), Alignment.TopCenter) { Column(Modifier.widthIn(max = LARGEUR).fillMaxWidth().padding(horizontal = MARGE), content = contenu) }

@Composable
fun Points(l: List<String>, style: TextStyle = Styles.lecture.copy(lineHeight = Styles.corps.lineHeight), contenu: @Composable (Int) -> Unit = { Texte(l[it], style) }) {
    val c = LocalCouleurs.current
    Column(verticalArrangement = Arrangement.spacedBy(9.dp)) {
        for (i in l.indices) Row(Modifier.height(IntrinsicSize.Min)) {
            Box(Modifier.width(18.dp).fillMaxHeight().drawBehind { drawLine(c.accent, Offset(0f, 12.dp.toPx()), Offset(8.dp.toPx(), 12.dp.toPx()), 1.dp.toPx()) })
            Box(Modifier.weight(1f)) { contenu(i) }
        }
    }
}

@Composable
fun Espace(h: Dp) = Spacer(Modifier.height(h))
