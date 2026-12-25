package fr.girouette

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.boolean
import kotlinx.serialization.json.double
import kotlinx.serialization.json.int
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.long
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import java.time.LocalDate
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.pow
import kotlin.math.sign
import kotlin.math.sin

class LogiqueTest {
    private val contenu = Contenu.lire(File("src/main/assets/contenu.json").readText())
    private val ref = Json.parseToJsonElement(javaClass.getResource("/reference.json")!!.readText()).jsonObject
    private fun JsonElement.nombres() = jsonArray.map { it.jsonPrimitive.double }
    private fun proche(nom: String, attendu: List<Double>, obtenu: List<Double>, eps: Double = 1e-9) {
        assertEquals(nom, attendu.size, obtenu.size)
        attendu.zip(obtenu).forEachIndexed { i, (a, b) -> assertTrue("$nom[$i] : attendu $a, obtenu $b", abs(a - b) <= eps * max(1.0, abs(a))) }
    }

    @Test fun `modeles identiques a la version web`() {
        val m = ref.getValue("modeles").jsonObject; fun r(nom: String) = m.getValue(nom).nombres()
        proche("geostrophique", r("geostrophique"), listOf(20.0, 48.0, 70.0).map { geostrophique(1.5, it) })
        proche("ventMO", r("ventMO"), listOf(-0.02, -0.005, 0.0, 0.02).flatMap { i -> listOf(5.0, 40.0, 200.0).map { ventMO(it, 0.03, i) } })
        proche("serieVent", r("serieVent"), serieVent().take(50)); proche("glissante", r("glissante"), glissante(serieVent(), 60).take(20))
        proche("spectre", r("spectre"), listOf(spectre(12.0, -18.0).estime, spectre(-20.0, -35.0).estime) + spectre(12.0, -18.0).y.take(40))
        proche("porte", r("porte"), listOf(100.0, 220.0, 400.0).map(vuParPorte(100.0, profil = ::jetEtroit)))
        val pts = balayer(10.0, 240.0, 0.5, bruit = 0.4); val a = ajuster(pts, 75.0)
        proche("balayer", r("balayer"), pts.flatMap { listOf(it.x, it.y) })
        proche("ajuster", r("ajuster"), listOf(a.u, a.v, a.w, a.vit, a.dir, a.residu, a.radiale(33.0)), 1e-7)
        val s = ajuster(balayer(10.0, 270.0, elev = 60.0, gradW = -0.008, secteur = 90.0), 60.0); proche("secteur", r("secteur"), listOf(s.vit, s.dir, s.w), 1e-6)
        proche("inertie", r("inertie"), inertie(6.0).let { listOf(it.x, it.y) })
        proche("thermique", r("thermique"), thermique(versUV(10.0, 215.0), 1.5, 180.0).let { listOf(it.haut.x, it.haut.y, it.v2, it.d2, it.rotation, it.advection) })
        val c = m.getValue("coupe").jsonArray; listOf(1.0 to 200.0, 3.0 to 900.0, 5.0 to 1900.0, 2.5 to 50.0).forEachIndexed { i, (x, z) -> proche("coupe", listOf(c[i].jsonPrimitive.double), listOf(coupe(x, z)!!)) }
        proche("cycle", r("cycle"), listOf(cycle(13.0, 300.0), cycle(20.0, 200.0), cycle(27.0, 150.0), cycle(34.0, 1200.0)))
        proche("rafales", r("rafales"), listOf(frontRafales(-5.0, 100.0), frontRafales(2.0, 200.0), frontRafales(10.0, 900.0), frontRafales(30.0, 300.0)))
        proche("replier", r("replier"), listOf(21.0, -15.0, 45.0).map { replier(it, 19.4) })
        proche("analyser", r("analyser"), analyser(9.0, 2.0, 13.0, 1.0).let { listOf(it.valeur, it.sigma, it.poids) })
        proche("regression", r("regression").take(3), regression(listOf(Pt(1.0, 2.1), Pt(2.0, 3.8), Pt(3.0, 6.3), Pt(4.0, 7.7))).let { listOf(it.pente, it.r2, it.biais) })
        proche("erreur", r("erreur"), listOf(erreur { episode(it - 2.5) }, erreur(::lissee)))
    }

    @Test fun `calculs identiques a la version web, au caractere pres`() {
        val l = ref.getValue("calculs").jsonArray; assertEquals(CALCULS.keys, l.map { it.jsonObject.getValue("id").jsonPrimitive.content }.toSet())
        for (e in l) {
            val o = e.jsonObject; fun t(k: String) = o.getValue(k).jsonPrimitive.content
            val c = CALCULS.getValue(t("id")).faire(Tirage(hasard(o.getValue("graine").jsonPrimitive.long)))
            assertEquals(t("q"), c.q); assertEquals(t("solution"), c.solution); assertEquals(t("unite"), c.unite); assertEquals(t("d"), "${c.d}")
            proche(t("id"), listOf(o.getValue("rep").jsonPrimitive.double, o.getValue("tol").jsonPrimitive.double), listOf(c.rep, c.tol))
            val p = o.getValue("pieges").jsonArray.map { it.jsonObject }
            assertEquals(p.map { it.getValue("m").jsonPrimitive.content }, c.pieges.map { it.second })
            proche("${t("id")} pièges", p.map { it.getValue("v").jsonPrimitive.double }, c.pieges.map { it.first })
        }
    }

    @Test fun `calculs, reponse arrondie acceptee, erreur refusee, piege reconnu`() {
        val h = hasard(12)
        for ((id, m) in CALCULS) repeat(200) {
            val c = m.faire(Tirage(h)); assertTrue(id, c.rep.isFinite() && contenu.dossiers.any { it.id == m.cours })
            assertTrue("$id ${c.rep}", corriger(c, lireNombre(nb(c.rep, c.d))!!).ok)
            assertFalse(id, corriger(c, c.rep * 1.4 + 2 * sign(c.rep) * 10.0.pow(-c.d)).ok)
            for ((p, _) in c.pieges) if (abs(p - c.rep) > max(abs(c.rep) * 0.1, 2 * 10.0.pow(-c.d))) assertNotNull("$id piège $p", corriger(c, p).message)
        }
        assertEquals(-3.5, lireNombre("−3,5")!!, 0.0); assertEquals(1200.0, lireNombre("1 200")!!, 0.0); assertNull(lireNombre("dix")); assertNull(lireNombre(""))
    }

    @Test fun `programme et cartes identiques a la version web`() {
        for (p in ref.getValue("programmes").jsonArray) { val o = p.jsonObject; assertEquals(o.getValue("jeux").jsonArray.map { it.jsonPrimitive.content }, programme(o.getValue("jour").jsonPrimitive.long)) }
        for (e in ref.getValue("cartes").jsonArray) {
            val o = e.jsonObject; val h = hasard(o.getValue("graine").jsonPrimitive.long); val c = creerCarte(h, o.getValue("sud").jsonPrimitive.boolean); val p = pointAutour(c, true, h); val (pts, bon) = troisPoints(c, h)!!
            val r = o.getValue("valeurs").nombres(); val obtenu = listOf(c.pression(0.3, 0.6), c.vent(0.4, 0.4), c.force(0.6, 0.5), p.first, p.second, p.third) + pts.flatMap { listOf(it.x, it.y) } + bon.toDouble() + c.isobare(1005.0).size.toDouble()
            proche("carte", r, obtenu, 1e-5) // le web dérive par différences finies, ici la dérivée est exacte
        }
    }

    @Test fun `contenu complet et relie`() {
        with(contenu) {
            assertEquals(382, fiches.size); assertEquals(27, dossiers.size); assertEquals(10, cas.size); assertEquals(13, beaufort.size)
            val ids = fiches.map { it.id } + questions.map { it.id }; assertEquals(ids.size, ids.toSet().size)
            for (d in dossiers) { assertEquals(d.id, 4, questionsDe(d.id).size); assertTrue(d.id, d.corps.all { it.t in listOf("h", "p", "l", "eq", "fig", "tab") }); assertTrue(COURS.any { it.id == coursDe(d) }) }
            for (c in cas) { c.dossiers.forEach { dossier(it) }; assertTrue(c.etapes.all { e -> e.options.count { it.juste } == 1 }) }
            for (id in listOf("vq-serrees", "v-coriolis", "vq-dep-nord", "vq-anti-nord", "vq-barbule")) fiche(id)
            val l = fiches.filter { !it.base }; val h = hasard(3)
            repeat(10) { for (f in l) { val q = question(f, l, h)!!; assertEquals(f.id, if (f.faux != null) 3 else 4, q.choix.size); assertEquals(f.id, q.choix.size, q.choix.toSet().size); assertTrue(q.bonne in q.choix) } }
            repeat(100) { val p = paires(l, emptyMap(), 100, 7, h); assertEquals(7, p.map(::reponse).toSet().size) }
        }
    }

    @Test fun `thematiques, tout est range et chaque exercice propose a de quoi tourner`() {
        val e = Etat(contenu, Depot({ null }) {}); val h = hasard(5)
        with(contenu) {
            assertEquals(listOf(9, 6, 6), COURS.map { thematiquesDe(it.id).size }); assertEquals(dossiers, thematiques.flatMap { dossiersDuTheme(it.id) })
            assertTrue(fiches.all { thematique(it.tq)!!.cours == it.th }); assertEquals(CALCULS.keys, thematiques.flatMap { calculsDuTheme(it.id) }.toSet()); assertEquals(cas.toSet(), thematiques.flatMap { casDuTheme(it.id) }.toSet())
            for (t in thematiques) {
                val l = e.posablesDe(t.id); val jeux = e.exercicesDe(t.id); assertTrue("${t.id} : ${l.size} fiches", l.size >= 10); assertTrue("${t.id} : $jeux", "rafale" in jeux)
                if ("frise" in jeux) repeat(20) { val ev = evenements(l, emptyMap(), 100, h); assertEquals(t.id, 8, ev.size); assertEquals(8, ev.map { it.an }.toSet().size) }
                if ("paires" in jeux) repeat(20) { val p = paires(l, emptyMap(), 100, 7, h); assertTrue(t.id, p.size >= 4 && p.all { it.tq == t.id }) }
                repeat(5) { for (f in l) assertNotNull(f.id, question(f, e.posables, h)) }
            }
            // Les erreurs proposées viennent de la même thématique dès qu'elle en a assez.
            repeat(20) { val q = question(fiche("v-m-cnr"), e.posables, h)!!; assertTrue(q.choix.all { c -> fiches.first { it.t == c }.tq == "signal" }) }
        }
    }
    @Test fun `thematiques, fiche personnelle, revision et records separes`() {
        val e = Etat(contenu, Depot({ null }) {}); val avant = e.acquis("signal").total
        e.depot.mettre(Fiche("", "vent", "Lobe", "Forme du faisceau", tq = "signal")); assertEquals(avant + 1, e.acquis("signal").total); assertEquals("signal", e.depot.fiches.single().tq)
        e.depot.mettre(e.depot.fiches.single().copy(th = "libre")); assertEquals("", e.depot.fiches.single().tq)
        e.depot.importer("""{"progres":{"mem":{"v-m-cnr":{"n":1,"du":1,"maj":1},"n-pax":{"n":1,"du":1,"maj":1}}},"fiches":[]}""")
        assertEquals(listOf("v-m-cnr"), e.dues("signal")); assertEquals(listOf("n-pax"), e.dues("antiquite")); assertEquals(listOf("v-m-cnr"), e.dues("vent")); assertEquals(listOf("n-pax"), e.dues("epoques")); assertTrue(e.dues("anglais").isEmpty())
        assertTrue(e.depot.partie("rafale", 9)); assertTrue(e.depot.partie("rafale", 4, "signal")); assertEquals(9, e.depot.progres.records["rafale"]); assertEquals(4, e.depot.progres.records["rafale.signal"])
    }

    @Test fun `chaque sujet a son programme et ses records`() {
        val e = Etat(contenu, Depot({ null }) {})
        for (s in COURS) { val p = e.plan(s.id); assertEquals(if (s.id == "vent") 3 else 2, p.size); assertTrue(e.debut(s.id)); assertTrue(p.none { it.fait }); assertEquals(s.id, contenu.coursDe(contenu.dossier(p[0].route.removePrefix("dossier-")))) }
        assertTrue(e.plan("libre").isEmpty()); assertEquals(setOf("souffle", "isobares", "paires", "rafale"), e.programmeDe("vent").toSet()); assertEquals(setOf("frise", "paires", "rafale"), e.programmeDe("epoques").toSet()); assertEquals(setOf("mot", "paires", "rafale"), e.programmeDe("anglais").toSet())
        e.depot.marquer("lecture", "epoques"); assertTrue(e.plan("epoques")[0].fait); assertFalse(e.plan("vent")[0].fait)
        e.depot.partie("rafale", 5, "signal", "vent"); assertTrue(e.plan("vent").last().fait); assertFalse(e.plan("anglais").last().fait)
        e.depot.partie("mot", 6, "anglais"); assertEquals(6, e.depot.progres.records["mot"]); e.depot.partie("rafale", 7, "anglais"); assertEquals(7, e.depot.progres.records["rafale.anglais"])
        repeat(4) { e.depot.mettre(Fiche("", "libre", "Réponse $it", "Question $it")) }; assertEquals(setOf("paires", "rafale"), e.programmeDe("libre").toSet()); assertEquals("4 fiches", e.resume("libre"))
    }

    @Test fun `memoire, monte quand la fiche est due, redescend sur erreur`() {
        var m = noter(null, true, 10); assertEquals(1 to 11L, m.n to m.du); assertEquals(m, noter(m, true, 10))
        m = noter(noter(m, true, 11), true, 14); assertEquals(3 to 21L, m.n to m.du)
        m = noter(m, false, 15); assertEquals(1 to 15L, m.n to m.du)
        val f = listOf("a", "b", "c").map { Fiche(it) }
        assertEquals(listOf("c", "b", "a"), choisir(f, mapOf("a" to Memoire(2, 50), "c" to Memoire(1, 9)), 10, 3).map { it.id })
        assertEquals(3, serie(setOf(8, 9, 10), 10)); assertEquals(2, serie(setOf(8, 9), 10)); assertEquals(0, serie(setOf(8), 10))
        assertEquals(20811L, jour(LocalDate.of(2026, 12, 24)))
    }

    @Test fun `vent, basse pression a gauche au nord, a droite au sud`() {
        val h = hasard(3)
        repeat(200) { k ->
            val sud = k % 2 == 1; val c = creerCarte(h, sud)
            for (basse in listOf(true, false)) {
                val (x, y, net) = pointAutour(c, basse, h); assertTrue(net > 0.8); val a = c.vent(x, y); val s = if (basse) c.bas else c.haut; val rx = x - s.x; val ry = y - s.y
                assertEquals(!basse != sud, rx * sin(a) - ry * cos(a) > 0); assertEquals(!basse, rx * cos(a) + ry * sin(a) > 0)
            }
            assertNotNull(troisPoints(c, h))
        }
        assertEquals(Triple(1, 1, 1), barbules(65))
    }

    @Test fun `saisie en anglais`() {
        val f = contenu.fiches.first { it.th == "anglais" }; val t = mot(f); assertTrue(t.mot.isNotEmpty() && '{' !in t.avant + t.mot + t.apres)
        assertEquals("s'attarder a", saisie(" S’attarder  à ")); assertTrue(contenu.fiches.filter(::composable).all { mot(it).mot.isNotBlank() })
    }

    @Test fun `depot, persiste, importe la version web, resiste a un texte illisible`() {
        var fichier: String? = null; val d = Depot({ fichier }, { fichier = it })
        d.noter("v-isobare", true); assertTrue(d.partie("rafale", 7)); assertFalse(d.partie("rafale", 3)); d.marquer("lecture", "vent"); d.marquer("lecture", "vent")
        val f = d.mettre(Fiche("", "libre", "Sauge", "Plante aromatique"))
        val e = Depot({ fichier }, {}); assertEquals("Sauge", e.fiches.single().t); assertEquals(3, e.faitLe(jour()).size); assertEquals(7, e.progres.records["rafale"])
        d.retirer(f.id); assertTrue(d.fiches.isEmpty())
        // Copie telle que l'écrit la version web
        val web = """{"progres":{"mem":{"v-isobare":{"n":4,"du":99999,"maj":9999999999999}},"jours":{"20811":{"mabc":"frise"}},"records":{"rafale":12}},"fiches":[{"id":"f-abc","th":"epoques","t":"","s":"Bataille","x":"","perso":true,"maj":5,"an":1515}]}"""
        assertTrue(d.importer(web)); assertEquals(4, d.progres.mem["v-isobare"]!!.n); assertEquals(12, d.progres.records["rafale"]); assertEquals("1515", reponse(d.fiches.single())); assertTrue("frise" in d.faitLe(20811))
        val avant = d.exporter(); assertFalse(d.importer("bonjour")); assertFalse(d.importer("{}")); assertEquals(avant, d.exporter())
        assertEquals(0, Depot({ "{cassé" }, {}).progres.mem.size)
        assertEquals(fusionner(d.progres, e.progres).mem, fusionner(e.progres, d.progres).mem)
    }

    @Test fun `nombres a la francaise`() {
        assertEquals("−3,5", nb(-3.5)); assertEquals("0,0", nb(-0.04)); assertEquals("0,03", court(0.03)); assertEquals("300", court(300.0)); assertEquals("0", court(0.0))
        assertEquals("10\u00a0m/s", insecable("10 m/s")); assertEquals("1\u00a0500\u00a0m", insecable("1 500 m")); assertEquals("«\u00a0a\u00a0»\u00a0?", insecable("« a » ?"))
        assertTrue(hypot(3.0, 4.0) == 5.0 && atan2(0.0, 1.0) == 0.0)
    }

    @Test fun `un export de la version web se reprend en entier`() {
        var texte: String? = null; val d = Depot({ texte }) { texte = it }
        assertTrue(d.importer(javaClass.getResource("/export-web.json")!!.readText()))
        assertEquals(1, d.progres.mem.getValue("v-coriolis").n); assertEquals(0, d.progres.mem.getValue("v-m-vad").n); assertEquals(12, d.progres.records["rafale"])
        assertEquals(setOf("lecture", "rafale"), d.progres.jours.values.single().values.toSet())
        val f = d.fiches.single(); assertEquals(1204, f.an); assertEquals("Fiche d’essai", f.s); assertEquals("Note", f.x)
        assertFalse(d.importer("autre chose")); assertEquals(d.fiches, Depot({ texte }) {}.fiches)
    }
}
