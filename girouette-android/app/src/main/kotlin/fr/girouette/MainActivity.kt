package fr.girouette

import android.os.Bundle
import android.speech.tts.TextToSpeech
import android.util.AtomicFile
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.core.view.WindowCompat
import fr.girouette.ui.App
import java.io.File
import java.util.Locale
import java.util.concurrent.Executors

class MainActivity : ComponentActivity() {
    private var parole: TextToSpeech? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge(navigationBarStyle = SystemBarStyle.auto(0, 0))
        val fichier = AtomicFile(File(filesDir, "girouette.json"))
        val depot = Depot({ runCatching { fichier.readFully().decodeToString() }.getOrNull() }) { texte ->
            ecriture.execute { val f = fichier.startWrite(); try { f.write(texte.encodeToByteArray()); fichier.finishWrite(f) } catch (_: java.io.IOException) { fichier.failWrite(f) } }
        }
        val etat = Etat(Contenu.lire(assets.open("contenu.json").use { it.readBytes().decodeToString() }), depot)
        parole = TextToSpeech(this) { statut ->
            val p = parole
            if (statut == TextToSpeech.SUCCESS && p != null && p.setLanguage(Locale.UK) >= TextToSpeech.LANG_AVAILABLE) etat.voix = { p.speak(it, TextToSpeech.QUEUE_FLUSH, null, "phrase") }
        }
        val barres = WindowCompat.getInsetsController(window, window.decorView)
        setContent { App(etat) { sombre -> barres.isAppearanceLightStatusBars = !sombre } }
    }
    override fun onDestroy() { parole?.shutdown(); parole = null; super.onDestroy() }

    private companion object { val ecriture = Executors.newSingleThreadExecutor() }
}
