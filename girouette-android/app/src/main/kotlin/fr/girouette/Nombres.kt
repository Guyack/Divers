package fr.girouette

import java.math.BigDecimal
import java.math.RoundingMode

/** Nombre à la française, avec un vrai signe moins : « −3,5 ». */
fun nb(x: Double, d: Int = 1): String = BigDecimal(x).setScale(d, RoundingMode.HALF_UP).toPlainString().replace('.', ',').replace('-', '−')
/** Nombre sans zéros inutiles : 300 → « 300 », 0,03 → « 0,03 ». */
fun court(x: Double): String = if (x == 0.0) "0" else BigDecimal.valueOf(x).stripTrailingZeros().toPlainString().replace('.', ',').replace('-', '−')

/** « 12,5 », « −3 », « 1.2e-4 » → nombre, sinon null. */
private val NOMBRE = Regex("^[+-]?(\\d+\\.?\\d*|\\.\\d+)(e[+-]?\\d+)?$", RegexOption.IGNORE_CASE)
fun lireNombre(t: String): Double? { val v = t.filterNot { it.isWhitespace() || it == '\u00a0' || it == '\u202f' }.replace(Regex("[−–]"), "-").replace(',', '.'); return if (NOMBRE.matches(v)) v.toDouble() else null }

fun pluriel(n: Int, mot: String) = "$n $mot${if (n > 1) "s" else ""}"

private val UNITES = Regex("(\\d) (?=(?:\\d{3}|m/s|m|km|h|s|ns|K|K/h|dB|hPa|MHz|kHz|THz|Hz|min|nœuds|minutes|mètres|%)(?![\\p{L}\\d]))")
private val SIGNES = Regex("([=−]) (?=[−\\d\\p{L}])")
/** Espaces insécables : entre un nombre et son unité, après « = », et avant la ponctuation double. */
fun insecable(t: String) = t.replace(UNITES, "$1\u00a0").replace(SIGNES, "$1\u00a0").replace(Regex(" ([:;?!»])"), "\u00a0$1").replace("« ", "«\u00a0")
