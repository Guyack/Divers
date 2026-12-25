package fr.girouette.ui

import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import fr.girouette.Contenu
import fr.girouette.bruit
import fr.girouette.hasard
import fr.girouette.melanger
import fr.girouette.mot

/** Histoire : une ligne par période, chacune à sa propre échelle, et un trait pour chaque événement du cours. */
@Composable
fun SceneDates(contenu: Contenu, modifier: Modifier = Modifier) {
    val lignes = remember(contenu) { contenu.thematiquesDe("epoques").map { t -> contenu.fiches.filter { it.tq == t.id }.mapNotNull { it.an }.sorted() }.filter { it.size > 1 } }
    val mesure = rememberTextMeasurer(); val style = Styles.petit.copy(fontSize = with(LocalDensity.current) { 12.dp.toSp() }, color = Color(0xFFD9BFB2))
    Canvas(modifier) {
        val marge = 20.dp.toPx(); val gauche = marge + 48.dp.toPx(); val large = size.width - gauche - marge; val pas = size.height * 0.86f / lignes.size; val trait = 1.1f.dp.toPx()
        lignes.forEachIndexed { i, l ->
            val y = size.height * 0.04f + pas * (i + 1); val a = l.first(); val b = l.last()
            drawLine(Color(0xFF8A6A5E), Offset(gauche, y), Offset(size.width, y), 0.8f.dp.toPx())
            for (an in l) { val x = gauche + large * (an - a) / (b - a); val h = pas * (0.3f + 0.42f * bruit(an.toDouble(), i.toDouble()).toFloat()); drawLine(Color(0xFFEBD8CD), Offset(x, y), Offset(x, y - h), trait) }
            // Plus bas, le titre du sujet prend la place des dates.
            if (y < size.height * 0.5f) { val t = mesure.measure("$a".replace('-', '−'), style); drawText(t, topLeft = Offset(gauche - 8.dp.toPx() - t.size.width, y - t.size.height + 3.dp.toPx())) }
        }
    }
}

/** Anglais : les phrases du cours à la suite, les mots à retenir en clair. Elles changent chaque jour. */
@Composable
fun ScenePhrases(contenu: Contenu, numero: Long, modifier: Modifier = Modifier) {
    val texte: AnnotatedString = remember(contenu, numero) {
        buildAnnotatedString { for (f in melanger(contenu.fiches.filter { it.ex != null }, hasard(numero * 31 + 7)).take(14)) { val m = mot(f); append(m.avant); withStyle(SpanStyle(color = Color(0xFFF3F6FB))) { append(m.mot) }; append(m.apres + " ") } }
    }
    val mesure = rememberTextMeasurer(); var taille by remember { mutableStateOf(IntSize.Zero) }; val style = Styles.rang.copy(fontSize = 21.sp, lineHeight = 31.sp, color = Color(0xFF7485AB))
    val pose = remember(texte, taille.width, mesure) { if (taille.width > 0) mesure.measure(texte, style, constraints = Constraints(maxWidth = taille.width * 11 / 10)) else null }
    Canvas(modifier.clipToBounds().onSizeChanged { taille = it }) { pose?.let { drawText(it, topLeft = Offset(-size.width * 0.05f, -8.dp.toPx())) } }
}
