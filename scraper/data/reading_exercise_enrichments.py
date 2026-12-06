"""
Curated Dutch translations, paragraph hints, and model answers for Qeryono reading exercises.
Keys are (exercise_id, row_index) matching reading_texts.exercises_json in surayt.db.
"""

from __future__ import annotations

from typing import TypedDict


class ExerciseEnrichment(TypedDict, total=False):
    question_nl: str
    answer_nl: str
    hint_paragraph_index: int


EXERCISE_ENRICHMENTS: dict[tuple[str, int], ExerciseEnrichment] = {
    # ------------------------------------------------------------------
    # read_01 (3.1): Het verhaal van de grootmoeder en de vos
    # ------------------------------------------------------------------
    ("ex_3_1_2_01", 0): {
        "question_nl": "1. Waarom ging de grootmoeder weg en liet zij de vos en de kat thuis achter?",
        "answer_nl": "Zij ging naar de kerk om te bidden en liet de vos en de kat thuis om op de melk te passen.",
        "hint_paragraph_index": 0,
    },
    ("ex_3_1_2_01", 1): {
        "question_nl": "2. Waarvoor had de grootmoeder de melk nodig?",
        "answer_nl": "Zij wilde er later dašëšto (een traditioneel gerecht met tarwe en melk) van maken.",
        "hint_paragraph_index": 0,
    },
    ("ex_3_1_2_01", 2): {
        "question_nl": "3. Wie verraadde dat de vos de melk had opgedronken?",
        "answer_nl": "De kat vertelde de grootmoeder dat de vos de melk had opgedronken.",
        "hint_paragraph_index": 2,
    },
    ("ex_3_1_2_01", 3): {
        "question_nl": "4. Hoe hakte de grootmoeder de staart van de vos af?",
        "answer_nl": "Zij werd erg boos, pakte een mes en sneed zijn staart af.",
        "hint_paragraph_index": 2,
    },
    ("ex_3_1_2_01", 4): {
        "question_nl": "5. Wat deed de vos allemaal om de melk terug te kunnen geven aan de grootmoeder?",
        "answer_nl": "Hij liep langs de geit (voor melk), de boom (voor bladeren), de smid (voor een bijl), de boer/bakker en anderen in een keten van tegenprestaties tot hij uiteindelijk melk kreeg.",
        "hint_paragraph_index": 3,
    },
    ("ex_3_1_2_01", 5): {
        "question_nl": "6. Wat vertelde de vos aan zijn vrienden over de schoonheid van zijn staart?",
        "answer_nl": "Hij probeerde zijn schaamte te verbergen en zei trots dat zijn nieuwe (of kortere) staart hem juist veel beter stond.",
        "hint_paragraph_index": 12,
    },
    ("ex_3_1_2_02", 0): {
        "question_nl": "1. Wat is het tegenovergestelde woord van 'laybe' (hij kan niet)?",
        "answer_nl": "Het tegenovergestelde van 'laybe' (hij kan niet) is 'kibe' (hij kan).",
    },
    ("ex_3_1_2_03", 0): {
        "question_nl": "2. Hoe kun je de vraag 'Ma elux štelux?' (Heb jij het gedronken?) op een andere manier stellen?",
        "answer_nl": "Bijvoorbeeld: 'Ma hat štelux u ḥalwo?' of 'Štelux u ḥalwo?'",
    },
    ("ex_3_1_2_04", 0): {
        "question_nl": "3. 'Zux marke!' (Ga hier weg!) is mannelijk enkelvoud; wat moeten het vrouwelijk enkelvoud en het meervoud zijn?",
        "answer_nl": "Vrouwelijk enkelvoud: 'Zax marke!'. Meervoud: 'Zuxu marke!' (of 'Zalluxu marke!').",
    },
    ("ex_3_1_2_07", 0): {
        "question_nl": "1. Hoe noemt men de echtgenoot van de grootmoeder (opa) in het Surayt?",
        "answer_nl": "Een grootvader heet 'qašo' of 'babo rabo' / 'qëššo' (afhankelijk van het dialect: 'qašto' is grootmoeder, 'qëššo' of 'sowo' is grootvader).",
    },
    ("ex_3_1_2_07", 1): {
        "question_nl": "2. Hoeveel dieren komen er in dit verhaal voor en welke zijn het?",
        "answer_nl": "In het verhaal komen onder andere de vos (taclo), de kat (qaṭën) en de geit (cezo) voor.",
        "hint_paragraph_index": 0,
    },
    ("ex_3_1_2_07", 2): {
        "question_nl": "3. In het verhaal komt de winter (saṯwo) voor; welke andere seizoenen zijn er?",
        "answer_nl": "Lente (rabico / buhoro), zomer (qayṭo) en herfst (tësroyoṯe / payësto).",
    },
    ("ex_3_1_2_07", 3): {
        "question_nl": "4. Welke beroepen die met de letter ḥeṯ (ܚ) beginnen komen in het verhaal voor? (Voorbeeld: ḥayoṭo, kleermaker)",
        "answer_nl": "Bijvoorbeeld 'ḥadodo' (smid) en 'ḥayoṭo' (kleermaker).",
        "hint_paragraph_index": 5,
    },
    # ------------------------------------------------------------------
    # read_02 (3.2): Het einde van de leugen
    # ------------------------------------------------------------------
    ("ex_3_2_2_01", 0): {
        "question_nl": "1. Wat is de taak van de herder?",
        "answer_nl": "De herder brengt de schapen en geiten van het dorp naar de berg om te grazen en beschermt ze tegen wolven en gevaar.",
        "hint_paragraph_index": 0,
    },
    ("ex_3_2_2_01", 1): {
        "question_nl": "2. Wanneer en waarvandaan haalden de bewoners van Kafro een nieuwe herder naar het dorp?",
        "answer_nl": "Elk voorjaar of wanneer er een herder nodig was, zochten de dorpsbewoners een nieuwe herder uit de omliggende streek.",
        "hint_paragraph_index": 1,
    },
    ("ex_3_2_2_01", 2): {
        "question_nl": "3. Wat deed de herder de eerste keer om de dorpsbewoners naar zich toe te laten komen?",
        "answer_nl": "Hij schreeuwde voor de grap om hulp alsof er een wolf de kudde aanviel, terwijl er niets aan de hand was.",
        "hint_paragraph_index": 3,
    },
    ("ex_3_2_2_01", 3): {
        "question_nl": "4. Waarom riep de herder de dorpsbewoners?",
        "answer_nl": "Eerst uit verveling om hen voor de gek te houden, maar later omdat er echt een wolf kwam.",
        "hint_paragraph_index": 4,
    },
    ("ex_3_2_2_01", 4): {
        "question_nl": "5. Wat gebeurde er toen de herder voor de derde keer om hulp riep?",
        "answer_nl": "De dorpsbewoners dachten dat hij opnieuw loog en kwamen niet helpen, waardoor de wolf de dieren aanviel.",
        "hint_paragraph_index": 7,
    },
    ("ex_3_2_2_01", 5): {
        "question_nl": "6. Welk besluit namen de dorpsbewoners uiteindelijk over de herder?",
        "answer_nl": "Zij vertrouwden hem niet meer en ontsloegen hem (stuurden hem weg).",
        "hint_paragraph_index": 10,
    },
    ("ex_3_2_2_05", 0): {
        "question_nl": "4. Schrijf het mannelijk en vrouwelijk enkelvoud van deze zinnen:",
        "answer_nl": "Zet de meervoudsvormen om naar 3e persoon mannelijk enkelvoud (hiye) en vrouwelijk enkelvoud (hiya).",
    },
    ("ex_3_2_2_07", 0): {
        "question_nl": "1. Welk werk doen de mensen in de dorpen meestal?",
        "answer_nl": "Landbouw, wijnbouw en veeteelt (schapen en geiten hoeden).",
    },
    ("ex_3_2_2_07", 1): {
        "question_nl": "2. Schrijf de namen van vijf dorpen in Tur Abdin op.",
        "answer_nl": "Bijvoorbeeld: Kafro, Midyat (Mëḏyaḏ), Ḥaḥ, Arkaḥ, Ṣalëḥ, Mzizaḥ, Cënwardo.",
    },
    ("ex_3_2_2_07", 2): {
        "question_nl": "3. Maak de volgende zinnen af (met tegenstellingen uit het verhaal):",
        "answer_nl": "b) karyo (korte tijd), c) raḥuqo (ver weg), d) komadcarre (brengt ze terug).",
    },
    ("ex_3_2_2_07", 3): {
        "question_nl": "4. Welke rol speelt liegen in het dagelijks leven van de samenleving?",
        "answer_nl": "Open reflectievraag: liegen schaadt vertrouwen, zoals het verhaal laat zien wanneer niemand je meer gelooft als je de waarheid spreekt.",
    },
    ("ex_3_2_2_07", 4): {
        "question_nl": "5. Wat vind jij van een leugentje om bestwil (een kleine leugen)?",
        "answer_nl": "Open meningvraag om in eigen woorden in het Surayt of Nederlands over na te denken.",
    },
    # ------------------------------------------------------------------
    # read_03 (3.3): De verdeling (Paluta)
    # ------------------------------------------------------------------
    ("ex_3_3_2_01", 0): {
        "question_nl": "1. Wat is de 'paluta'?",
        "answer_nl": "Een traditionele vorm van onderlinge burenhulp waarbij dorpsgenoten elkaar gratis helpen bij groot werk (zoals oogsten of bouwen).",
        "hint_paragraph_index": 8,
    },
    ("ex_3_3_2_01", 1): {
        "question_nl": "2. Voor wie wordt de paluta georganiseerd?",
        "answer_nl": "Voor een dorpsgenoot of familie die groot werk te doen heeft op het land, in de wijngaard of bij het huis.",
        "hint_paragraph_index": 9,
    },
    ("ex_3_3_2_01", 2): {
        "question_nl": "3. Waarom kwam de pastoor langs bij de familie Barṣawmo?",
        "answer_nl": "Hij kwam om de familie uit te nodigen of te vragen om hulp bij een paluta (gemeenschappelijk werk).",
        "hint_paragraph_index": 5,
    },
    ("ex_3_3_2_01", 3): {
        "question_nl": "4. Wat gebeurde er terwijl ze met de pastoor aan het praten waren en wat deden zij toen?",
        "answer_nl": "De elektriciteit viel uit, waarop de vader de olielamp aanstak en het gesprek vrolijk doorging.",
        "hint_paragraph_index": 2,
    },
    ("ex_3_3_2_01", 4): {
        "question_nl": "5. Wat eten de helpers van de paluta tijdens de lunch en wie maakt dat klaar?",
        "answer_nl": "Twee of drie vrouwen koken een voedzame maaltijd met vlees, rijst en bonen (of linzen met uien en druivenstroop tijdens de vastentijd).",
        "hint_paragraph_index": 10,
    },
    ("ex_3_3_2_07", 0): {
        "question_nl": "1. Welke maanden zijn de 'tësroyoṯe' (herfstmaanden)?",
        "answer_nl": "Tëšrin qamoyo (oktober) en Tëšrin ḥaroyo (november).",
    },
    ("ex_3_3_2_07", 1): {
        "question_nl": "2. Hoe heten de maaltijden in het Surayt: a) ontbijt, b) lunch, c) avondeten?",
        "answer_nl": "a) fṭarto (ontbijt), b) crayto (middageten), c) ḥšamto (avondeten).",
    },
    ("ex_3_3_2_07", 2): {
        "question_nl": "3. Schrijf de betekenis van deze uitdrukkingen op:",
        "answer_nl": "a) cal ac cayne: heel graag / met plezier; b) betfaq: toevallig / bij toeval; c) comër baytux: moge je huis gezegend blijven (dankjewel).",
    },
    ("ex_3_3_2_07", 4): {
        "question_nl": "4. Welke zoetigheden maken Suryoye van druivensap?",
        "answer_nl": "Onder andere bastiq (druivenleer), ḥälile en malban (zoete worsten met walnoten en druivenstroop).",
        "hint_paragraph_index": 10,
    },
    ("ex_3_3_2_07", 5): {
        "question_nl": "5. Wat is een 'ṣopa daq qayse' (houtkachel) en waarvoor dient hij?",
        "answer_nl": "Een houtkachel die het huis verwarmt in de winter en waarop vaak ook thee of eten wordt warmgehouden.",
        "hint_paragraph_index": 0,
    },
    # ------------------------------------------------------------------
    # read_04 (3.4): Suryoyo wijn
    # ------------------------------------------------------------------
    ("ex_3_4_2_01", 0): {
        "question_nl": "1. Hoeveel soorten wijn worden er in Tur Abdin gemaakt en welke zijn dat?",
        "answer_nl": "Er worden voornamelijk rode en witte wijn (en traditionele huiswijn) gemaakt van lokale druivenrassen uit Tur Abdin.",
        "hint_paragraph_index": 1,
    },
    ("ex_3_4_2_01", 1): {
        "question_nl": "2. Wijn wordt gemaakt van druiven; hoe gebeurt het uitzoeken (selecteren) van de druiven?",
        "answer_nl": "De rijpe, gezonde trossen worden zorgvuldig met de hand geplukt en gesorteerd, waarbij beschadigde druiven worden verwijderd.",
        "hint_paragraph_index": 2,
    },
    ("ex_3_4_2_01", 2): {
        "question_nl": "3. Hoe werd wijn vroeger in Tur Abdin gemaakt?",
        "answer_nl": "Vroeger werden de druiven met de voeten getreden in stenen bakken (macṣarto) en op natuurlijke wijze vergist in aardewerken kruiken.",
        "hint_paragraph_index": 3,
    },
    ("ex_3_4_2_01", 3): {
        "question_nl": "4. Welk verschil is er tussen het wijnmaken van vroeger en dat van vandaag?",
        "answer_nl": "Tegenwoordig worden moderne persen, roestvrijstalen tanks en gecontroleerde gisting gebruikt, terwijl het vroeger volledig handwerk was.",
        "hint_paragraph_index": 5,
    },
    ("ex_3_4_2_01", 4): {
        "question_nl": "5. Waarin wordt de wijn bewaard, vroeger en nu?",
        "answer_nl": "Vroeger in grote aardewerken kruiken of vaten; tegenwoordig in moderne tanks, eikenhouten vaten en glazen flessen.",
        "hint_paragraph_index": 6,
    },
    ("ex_3_4_2_07", 0): {
        "question_nl": "1. Schrijf kort over de geschiedenis van wijn.",
        "answer_nl": "Open schrijfopdracht: vat in enkele zinnen samen hoe oud de wijntraditie in Mesopotamie en Tur Abdin is.",
        "hint_paragraph_index": 0,
    },
    ("ex_3_4_2_07", 1): {
        "question_nl": "2. Waarom maken in de streek Tur Abdin vooral de Suryoye wijn?",
        "answer_nl": "Omdat wijn een lange culturele en christelijk-liturgische traditie heeft bij de Suryoye, terwijl moslim-buren doorgaans geen alcohol produceren.",
        "hint_paragraph_index": 0,
    },
    ("ex_3_4_2_07", 2): {
        "question_nl": "3. Ken jij zelf ook een manier om wijn te maken?",
        "answer_nl": "Open gespreksvraag over eigen kennis of familie-ervaring met wijnmaken.",
    },
    ("ex_3_4_2_07", 3): {
        "question_nl": "4. Schrijf wat jij denkt over alcoholgebruik onder jongeren.",
        "answer_nl": "Open meningvraag over verantwoord omgaan met alcohol.",
    },
    ("ex_3_4_2_07", 4): {
        "question_nl": "5. Wat zijn de positieve en negatieve kanten van alcohol drinken?",
        "answer_nl": "Open reflectievraag: sociaal/cultureel gebruik versus gezondheids- en verslavingsrisico's.",
    },
    # ------------------------------------------------------------------
    # read_05 (3.5): Weefgetouw (internet) en sociale media
    # ------------------------------------------------------------------
    ("ex_3_5_2_01", 0): {
        "question_nl": "1. Waar haalden mensen vroeger het nieuws vandaan voor de tijd van het internet (nawlo)?",
        "answer_nl": "Via kranten, radio, televisie, brieven en rechtstreekse gesprekken.",
        "hint_paragraph_index": 0,
    },
    ("ex_3_5_2_01", 1): {
        "question_nl": "2. Welke betekenis heeft het begrip 'social media'?",
        "answer_nl": "Digitale platforms en apps waarop mensen berichten, foto's, video's en nieuws met elkaar delen en direct contact houden.",
        "hint_paragraph_index": 2,
    },
    ("ex_3_5_2_01", 2): {
        "question_nl": "3. Op welke manier hebben mensen tegenwoordig meestal contact met elkaar?",
        "answer_nl": "Vooral via smartphones, chat-apps en sociale media op het internet.",
        "hint_paragraph_index": 3,
    },
    ("ex_3_5_2_01", 3): {
        "question_nl": "4. Wat zijn de voor- en nadelen van het internet?",
        "answer_nl": "Voordelen: snelle informatie, onderwijs en contact over lange afstanden. Nadelen: tijdverlies, nepnieuws en verlies van privacy.",
        "hint_paragraph_index": 5,
    },
    ("ex_3_5_2_01", 4): {
        "question_nl": "5. Wat zegt de schrijfster over persoonlijke privacy (diloyuṯo qnumayto)?",
        "answer_nl": "Zij waarschuwt dat men voorzichtig moet zijn met wat men online deelt, omdat persoonlijke gegevens gemakkelijk verspreid of misbruikt kunnen worden.",
        "hint_paragraph_index": 7,
    },
    ("ex_3_5_2_02", 0): {
        "question_nl": "1. Analyseer de werkwoordsvormen (stam, stamformatie, tijd, persoon, suffix) en schrijf er een voorbeeldzin mee:",
        "answer_nl": "Volg het model van 'komaḥwele' (stam ḥwy, stam III, tegenwoordige tijd, 3e pers. m. enk., met objectsuffix).",
    },
    ("ex_3_5_2_09", 0): {
        "question_nl": "1. Welke apps gebruik jij het meest en wat is hun functie?",
        "answer_nl": "Open spreek- of schrijfopdracht over je eigen app-gebruik.",
    },
    ("ex_3_5_2_09", 1): {
        "question_nl": "2. Welke voordelen zie jij in sociale media?",
        "answer_nl": "Open vraag: bijvoorbeeld contact met familie in de diaspora en het delen van Surayt-taal en cultuur.",
    },
    ("ex_3_5_2_09", 2): {
        "question_nl": "3. Zou jij kunnen terugkeren naar de tijd voor de smartphone?",
        "answer_nl": "Open reflectievraag.",
    },
    ("ex_3_5_2_09", 3): {
        "question_nl": "4. Hoeveel tijd besteed je per dag op je smartphone en waaraan?",
        "answer_nl": "Open reflectievraag over schermtijd.",
    },
    ("ex_3_5_2_09", 4): {
        "question_nl": "5. Begrijp je wat men bedoelt met deze woorden? Schrijf korte zinnen:",
        "answer_nl": "a) nawlo: het internet (letterlijk weefgetouw/web); b) taḥrazto yulfonayto: onderwijsprogramma / educatieve app; c) diloyuṯo qnumayto: persoonlijke privacy.",
    },
    # ------------------------------------------------------------------
    # read_06 (3.6): Terugkeer uit Amerika na de Sayfo
    # ------------------------------------------------------------------
    ("ex_3_6_2_01", 0): {
        "question_nl": "1. Vertel kort waar dit verhaal over gaat.",
        "answer_nl": "Het verhaal gaat over een vader uit Tur Abdin die naar Amerika vertrok om te werken, tijdens de Sayfo zijn familie probeerde te redden en daarna terugkeerde naar een verwoest thuisland.",
        "hint_paragraph_index": 0,
    },
    ("ex_3_6_2_01", 1): {
        "question_nl": "2. Waarom wilden mensen naar Amerika gaan?",
        "answer_nl": "Om werk te vinden, geld te verdienen en armoede en onveiligheid te ontvluchten.",
        "hint_paragraph_index": 1,
    },
    ("ex_3_6_2_01", 2): {
        "question_nl": "3. Hoe konden zij in Amerika werken zonder de Engelse taal te spreken?",
        "answer_nl": "Zij hielpen elkaar via landgenoten die er al waren en deden fysiek fabrieks- of handwerk waarvoor weinig Engels nodig was.",
        "hint_paragraph_index": 4,
    },
    ("ex_3_6_2_01", 3): {
        "question_nl": "4. Wat gebeurde er in Turkije terwijl de vader in Amerika was?",
        "answer_nl": "De Eerste Wereldoorlog en de Sayfo (genocide van 1915 op de Suryoye en andere christenen) braken uit, waarbij veel dorpen en families werden getroffen.",
        "hint_paragraph_index": 7,
    },
    ("ex_3_6_2_01", 4): {
        "question_nl": "5. Wat zag hij nadat hij naar Tur Abdin terugkeerde en wat deed hij toen?",
        "answer_nl": "Hij trof grote verwoesting en verlies aan, zocht zijn overlevende verwanten op en probeerde het leven opnieuw op te bouwen.",
        "hint_paragraph_index": 13,
    },
    ("ex_3_6_2_02", 0): {
        "question_nl": "1. Zet de volgende zinnen in de verleden tijd (zabno d šafëc):",
        "answer_nl": "Verander de tegenwoordige/toekomende werkwoordsvormen (ko-, gëd-) naar de verleden tijd.",
    },
    ("ex_3_6_2_06", 0): {
        "question_nl": "5. Schrijf vijf zinnen uit het verhaal op waarin het voegwoord /d/ met verschillende betekenissen voorkomt.",
        "answer_nl": "Het partikel 'd' kan onder andere 'dat', 'om te', 'van' of 'die/welke' betekenen.",
    },
    ("ex_3_6_2_07", 0): {
        "question_nl": "1. Wat is de Sayfo? Schrijf kort in je eigen woorden.",
        "answer_nl": "De Sayfo (letterlijk: het Zwaard) verwijst naar de genocide in 1915 op de Suryoye (Arameeers/Syriers/Assyriers) in het Ottomaanse Rijk.",
    },
    ("ex_3_6_2_07", 1): {
        "question_nl": "2. Wat gebeurde er tijdens de Sayfo in Tur Abdin?",
        "answer_nl": "Veel dorpen werden aangevallen, mensen vluchtten naar versterkte dorpen zoals Midyat, Ḥaḥ en Cënwardo, en talloze families kwamen om.",
    },
    ("ex_3_6_2_07", 2): {
        "question_nl": "3. Waarom is het belangrijk voor Suryoye om de Sayfo niet te vergeten?",
        "answer_nl": "Ter nagedachtenis aan de slachtoffers, voor erkenning en om de eigen geschiedenis en identiteit door te geven aan volgende generaties.",
    },
    ("ex_3_6_2_07", 3): {
        "question_nl": "4. Welke rol speelde het geloof (tawdiṯo) tijdens de Sayfo?",
        "answer_nl": "Het christelijke geloof was enerzijds de reden waarom de Suryoye doelwit waren, en anderzijds een bron van troost en samenhorigheid.",
    },
    ("ex_3_6_2_07", 4): {
        "question_nl": "5. Welke getuigenissen bestaan er van Suryoye over de Sayfo?",
        "answer_nl": "Mondelinge familieoverleveringen, liederen, kloosterkronieken en geschreven memoires van overlevenden.",
    },
    # ------------------------------------------------------------------
    # read_07 (3.7): Twee jongens uit Arkaḥ
    # ------------------------------------------------------------------
    ("ex_3_7_2_01", 0): {
        "question_nl": "1. Met wie en waarheen ging Gabro om het vee te hoeden?",
        "answer_nl": "Gabro ging samen met zijn neef/vriend Šamcën naar de berg van Badëbbe om het vee te hoeden.",
        "hint_paragraph_index": 0,
    },
    ("ex_3_7_2_01", 1): {
        "question_nl": "2. Wat vonden zij toen ze rustig in de schaduw zaten?",
        "answer_nl": "Zij vonden ongeopende blikjes met eten die daar lagen, controleerden het etiket en aten ervan.",
        "hint_paragraph_index": 2,
    },
    ("ex_3_7_2_01", 2): {
        "question_nl": "3. Schrijf wat er gebeurde toen Šamcën en Gabro de gendarmerie (jandërma) zagen.",
        "answer_nl": "Zij schrokken erg en werden aangehouden en ondervraagd door de soldaten.",
        "hint_paragraph_index": 4,
    },
    ("ex_3_7_2_01", 3): {
        "question_nl": "4. Wat deed de gendarmerie op de berg van Badëbbe?",
        "answer_nl": "Zij voerden militaire patrouilles en zuiveringsacties uit in de bergen vanwege het conflict in de regio.",
        "hint_paragraph_index": 5,
    },
    ("ex_3_7_2_01", 4): {
        "question_nl": "5. Waarom sloeg de commandant van de gendarmerie Gabro?",
        "answer_nl": "Omdat hij de jongens ervan verdacht betrokken te zijn bij de tegenstanders of hun proviand te hebben meegenomen.",
        "hint_paragraph_index": 7,
    },
    ("ex_3_7_2_02", 0): {
        "question_nl": "1. Zet de volgende zinnen om naar de vrouwelijke vorm (lišono d aṯto):",
        "answer_nl": "Pas werkwoorden en bijvoeglijke naamwoorden aan van mannelijk naar vrouwelijk enkelvoud (zoals in voorbeeld a).",
    },
    ("ex_3_7_2_06", 0): {
        "question_nl": "5. Zet de vertellers in de onderstaande tekst om van 'wij' (aḥna) naar 'zij' (hënne):",
        "answer_nl": "Vervang alle 1e persoon meervoud-vormen (wayna, ḥzelan, azzan, mlelan) door 3e persoon meervoud (wayne, ḥzalle, azzën, mlelle).",
    },
    ("ex_3_7_2_07", 0): {
        "question_nl": "1. Schrijf op wat je weet over het conflict in Turkije met de Koerden.",
        "answer_nl": "Open achtergrondvraag over het langdurige conflict in Zuidoost-Turkije en de impact daarvan op dorpen in Tur Abdin.",
    },
    ("ex_3_7_2_07", 1): {
        "question_nl": "2. Wat bedoelt de schrijver met de zin dat zij de bergen 'schoonmaakten van degenen daarbuiten'?",
        "answer_nl": "Hij verwijst eufemistisch naar militaire acties tegen gewapende strijders die zich in de bergen schuilhielden.",
        "hint_paragraph_index": 5,
    },
    ("ex_3_7_2_07", 2): {
        "question_nl": "3. Welke schade leden de Suryoye door de strijd tussen het Turkse leger en de Koerden?",
        "answer_nl": "Veel dorpen werden onveilig, het dagelijks leven en de landbouw werden verstoord, en grote aantallen Suryoye emigreerden naar Europa.",
    },
    ("ex_3_7_2_07", 3): {
        "question_nl": "4. Zoek op internet informatie op over het dorp Arkaḥ (bewoners, Turkse naam, ligging, enz.).",
        "answer_nl": "Arkaḥ (Turks: Uckoy) ligt in Tur Abdin nabij Midyat en is bekend om het nabijgelegen klooster van Mor Malke.",
    },
    # ------------------------------------------------------------------
    # read_08 (3.8): Kloosters in Tur Abdin
    # ------------------------------------------------------------------
    ("ex_3_8_2_01", 0): {
        "question_nl": "1. Welke informatie geeft de schrijver over de kloosters? Schrijf kort in je eigen woorden:",
        "answer_nl": "Vat per klooster (Mor Gabriel, Mor Yacqub Ḥbišoyo, Yoldaṯ Aloho d Ḥaḥ, Mor Malke, Mor Yacqub d Qarno, Mor Awgin) ligging, stichting en huidige betekenis samen.",
        "hint_paragraph_index": 1,
    },
    ("ex_3_8_2_01", 7): {
        "question_nl": "2. Schrijf kort iets over de ouderdom van de kloosters in Tur Abdin.",
        "answer_nl": "Veel kloosters in Tur Abdin stammen al uit de 4e en 5e eeuw na Christus en behoren tot de oudste nog actieve christelijke kloosters ter wereld.",
        "hint_paragraph_index": 0,
    },
    ("ex_3_8_2_01", 8): {
        "question_nl": "3. Wat weet je over het patriarchaat van de Syrisch-Orthodoxe Kerk en waar was de zetel in Tur Abdin?",
        "answer_nl": "Het patriarchaat had eeuwenlang een belangrijke zetel in Tur Abdin, onder meer in het klooster Dayro d Kurkmo (Mor Hananyo / Saffron-klooster) en in Mor Yacqub in Ṣalëḥ.",
        "hint_paragraph_index": 4,
    },
    ("ex_3_8_2_01", 9): {
        "question_nl": "4. Hoeveel monniken wonen er tegenwoordig in het klooster van Mor Awgin?",
        "answer_nl": "In het klooster van Mor Awgin woont en werkt weer een kleine gemeenschap (begonnen met een monnik die het klooster na jaren van leegstand nieuw leven inblies).",
        "hint_paragraph_index": 12,
    },
    ("ex_3_8_2_09", 0): {
        "question_nl": "5. Zoek de fouten in deze tekst over het klooster van Mor Yacqub en schrijf de tekst opnieuw:",
        "answer_nl": "Vergelijk de tekst met de alinea over Mor Yacqub in het verhaal (zoals de bewoners van Ṣalëḥ en de beoordeling dat het juist wel een mooi klooster is).",
        "hint_paragraph_index": 4,
    },
    ("ex_3_8_2_10", 0): {
        "question_nl": "1. Welke rol spelen de kloosters bij de Suryoye?",
        "answer_nl": "Zij zijn geestelijke, culturele en educatieve centra waar de liturgie, de taal en de geschiedenis worden bewaard.",
    },
    ("ex_3_8_2_10", 1): {
        "question_nl": "2. Mor Malke ligt in de streek Rayite. Wat weet je over deze streek?",
        "answer_nl": "Rayite is een historisch gebied in Tur Abdin met meerdere oude Suryoye-dorpen en kloosters nabij Arkaḥ.",
    },
    ("ex_3_8_2_10", 2): {
        "question_nl": "3. Wie wonen er in de kloosters en waarom?",
        "answer_nl": "Monniken, nonnen, leraren en studenten die zich wijden aan gebed, studie, gastvrijheid en het bewaren van het erfgoed.",
    },
    ("ex_3_8_2_10", 3): {
        "question_nl": "4. Het klooster van Mor Gabriel is vandaag een hoofdcentrum in Tur Abdin. Waardoor heeft het deze status bereikt?",
        "answer_nl": "Door zijn ononderbroken geschiedenis sinds 397 n.Chr., de bisschopszetel, het onderwijs en de grote aantrekkingskracht op pelgrims uit de hele wereld.",
    },
    ("ex_3_8_2_10", 4): {
        "question_nl": "5. Wat weet je over de kloosters die de Suryoye in Europa hebben?",
        "answer_nl": "In Europa zijn onder andere het Mor Efrem-klooster in Glane (Nederland), Mor Yacqub d Sarug in Warburg (Duitsland) en Mor Awgin in Arth (Zwitserland).",
    },
    # ------------------------------------------------------------------
    # read_09 (3.9): Wie is Naum Faik?
    # ------------------------------------------------------------------
    ("ex_3_9_2_01", 0): {
        "question_nl": "1. Vat kort samen wat je over het leven van Naum Faik hebt geleerd.",
        "answer_nl": "Naum Faik (1868-1930) was een pionier, schrijver, leraar en journalist uit Diyarbakir (Omid) die zich inzette voor de eenheid, taal en bewustwording van het Suryoyo-volk.",
        "hint_paragraph_index": 0,
    },
    ("ex_3_9_2_01", 1): {
        "question_nl": "2. Wat was de moedertaal van Naum Faik en in welke talen schreef hij?",
        "answer_nl": "Hij beheerste en schreef in meerdere talen, waaronder Syrisch (Suryoyo), Turks (vaak in Garshuni/Syrisch schrift), Arabisch en later ook in de VS.",
        "hint_paragraph_index": 4,
    },
    ("ex_3_9_2_01", 2): {
        "question_nl": "3. Welke rol speelde Naum Faik in het nationale ontwaken (ciruṯo) van het Suryoyo-volk?",
        "answer_nl": "Hij riep op tot eenheid over kerkelijke grenzen heen, richtte kranten en verenigingen op en stimuleerde onderwijs en trots op de eigen taal en geschiedenis.",
        "hint_paragraph_index": 9,
    },
    ("ex_3_9_2_01", 3): {
        "question_nl": "4. Hoe heetten de tijdschriften en kranten waarin hij schreef?",
        "answer_nl": "Onder andere 'Kawkab Madënḥo' (Ster van het Oosten), 'Šifuro' en 'Beṯ-Nahrin'.",
        "hint_paragraph_index": 12,
    },
    ("ex_3_9_2_01", 4): {
        "question_nl": "5. Naum Faik verliet zijn thuisland op jongere leeftijd. Wat was de reden en waar ging hij uiteindelijk heen?",
        "answer_nl": "Vanwege politieke druk en onveiligheid in het Ottomaanse Rijk emigreerde hij in 1912 uiteindelijk naar de Verenigde Staten.",
        "hint_paragraph_index": 18,
    },
    ("ex_3_9_2_06", 0): {
        "question_nl": "5. Schrijf deze uitdrukking in de vrouwelijke vorm:",
        "answer_nl": "Mannelijk: 'hawiwa mšamho'. Vrouwelijk: 'hawyowa mšamaḥto'.",
    },
    ("ex_3_9_2_07", 0): {
        "question_nl": "1. Kende je Naum Faik al van eerder of heb je iets nieuws geleerd?",
        "answer_nl": "Open reflectievraag over wat je nieuw hebt geleerd uit zijn biografie.",
    },
    ("ex_3_9_2_07", 1): {
        "question_nl": "2. Wat bedoelen Suryoye-denkers met het woord 'ciruṯo' (ontwaken)?",
        "answer_nl": "Cultureel, taalkundig en historisch bewustzijn en streven naar eenheid en behoud van identiteit.",
    },
    ("ex_3_9_2_07", 2): {
        "question_nl": "3. Ken je namen van tijdschriften of kranten die Naum Faik heeft uitgegeven?",
        "answer_nl": "Bijvoorbeeld 'Kawkab Madënḥo' en 'Beṯ-Nahrin'.",
    },
    ("ex_3_9_2_07", 3): {
        "question_nl": "4. Heb je kennis over de journalistiek bij de Suryoye?",
        "answer_nl": "Open vraag over historische en hedendaagse Suryoye-media.",
    },
    ("ex_3_9_2_07", 4): {
        "question_nl": "5. Schrijf over de huidige media van de Suryoye (je mag informatie opzoeken op internet):",
        "answer_nl": "Denk aan tijdschriften/kranten, radiozenders, televisiezenders (zoals Suryoyo Sat / Suroyo TV), websites en sociale media.",
    },
    # ------------------------------------------------------------------
    # read_10 (3.10): Werk bij de rechtbank
    # ------------------------------------------------------------------
    ("ex_3_10_2_01", 0): {
        "question_nl": "1. Wat is het werk van de schrijfster bij de rechtbank en hoe kwam zij aan dit werk?",
        "answer_nl": "Zij werkt als griffier/juridisch medewerker op het gebied van vreemdelingen- en asielzaken, nadat zij rechten studeerde aan de universiteit en na vijf jaar zorg voor haar kinderen solliciteerde.",
        "hint_paragraph_index": 0,
    },
    ("ex_3_10_2_01", 1): {
        "question_nl": "2. Waarom vond de schrijfster het werk in het begin moeilijk?",
        "answer_nl": "Omdat zij na haar studie vijf jaar thuis was geweest voor haar kinderen en moest wennen aan de juridische praktijk en emotionele asielverhalen.",
        "hint_paragraph_index": 1,
    },
    ("ex_3_10_2_01", 2): {
        "question_nl": "3. Welke partijen zijn er aanwezig in de rechtbank?",
        "answer_nl": "De rechter, de griffier, de asielzoeker, de advocaat, de vertegenwoordiger van het ministerie (IND) en een tolk.",
        "hint_paragraph_index": 2,
    },
    ("ex_3_10_2_01", 3): {
        "question_nl": "4. Waarom moet er een tolk aanwezig zijn bij de rechtbank?",
        "answer_nl": "Zodat de vluchteling zijn of haar verhaal nauwkeurig in de eigen taal kan vertellen en alles wat er gezegd wordt eerlijk wordt vertaald.",
        "hint_paragraph_index": 3,
    },
    ("ex_3_10_2_01", 4): {
        "question_nl": "5. Wie neemt de beslissing over verblijf of terugkeer van vluchtelingen?",
        "answer_nl": "De rechter toetst het besluit en spreekt uiteindelijk het vonnis uit (na het oordeel van het ministerie).",
        "hint_paragraph_index": 4,
    },
    ("ex_3_10_2_01", 5): {
        "question_nl": "6. Welke rol heeft het Ministerie van Justitie in asielzaken?",
        "answer_nl": "Het ministerie (de immigratiedienst) beoordeelt de asielaanvraag en verdedigt haar standpunt tijdens de zitting.",
        "hint_paragraph_index": 4,
    },
    ("ex_3_10_2_01", 6): {
        "question_nl": "7. Wanneer krijgen vluchtelingen toestemming om in Nederland te blijven?",
        "answer_nl": "Wanneer hun verhaal geloofwaardig wordt bevonden en zij bij terugkeer gevaar lopen of vervolging vrezen.",
        "hint_paragraph_index": 5,
    },
    ("ex_3_10_2_02", 0): {
        "question_nl": "1. Zoek welke voegwoorden (esore) in deze tekst voorkomen:",
        "answer_nl": "Let op woorden zoals 'bëṯër me d' (nadat), 'w' (en), 'd' (dat/die).",
    },
    ("ex_3_10_2_06", 0): {
        "question_nl": "5. Vul op de lege plek het juiste vraagwoord in (zoals kmo, ayna, man, qay):",
        "answer_nl": "Kies per zin het passende vraagwoord: ayna (welke), kmo (hoeveel), man (wie) of b kmo (voor hoeveel).",
    },
    ("ex_3_10_2_07", 0): {
        "question_nl": "1. Leg in je eigen woorden deze vijf begrippen uit die met de rechtbank te maken hebben:",
        "answer_nl": "qonuno (wet), sniġro (advocaat), ṣbuṯo dag galwoye (asiel-/vluchtelingenzaak), taḥuyoṯe (bewijzen/verklaringen), mafsonuṯo lë fyošo (verblijfsvergunning).",
    },
    ("ex_3_10_2_07", 6): {
        "question_nl": "2. Wat is het verschil tussen de taak van een rechter (dayanto/dayono) en een advocaat (sniġarto/sniġro)?",
        "answer_nl": "De advocaat verdedigt de belangen van een partij; de rechter is onpartijdig en neemt de uiteindelijke beslissing op basis van de wet.",
    },
    ("ex_3_10_2_07", 7): {
        "question_nl": "3. Welke vluchtelingen hebben recht om in Nederland te blijven?",
        "answer_nl": "Mensen die in hun land van herkomst gegronde vrees hebben voor vervolging, oorlog of onmenselijke behandeling.",
    },
    ("ex_3_10_2_07", 8): {
        "question_nl": "4. Hoe kijk jij naar vluchtelingenzaken in jouw land?",
        "answer_nl": "Open meningvraag.",
    },
    ("ex_3_10_2_07", 9): {
        "question_nl": "5. Vertel iets over de vluchtelingenwetgeving in jouw land.",
        "answer_nl": "Open spreek- of schrijfopdracht.",
    },
    ("ex_3_10_2_07", 10): {
        "question_nl": "6. Heb je de laatste jaren contact of werk gehad met vluchtelingen uit het Midden-Oosten?",
        "answer_nl": "Open gespreksvraag.",
    },
}
