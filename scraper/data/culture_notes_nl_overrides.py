"""
Dutch replacements for the three culture notes left in German in surayt_seed.json.

Pure data module: contains no SQLite calls or control flow.
Uses ordered (old, new) substring replacements applied to both body_nl and tables_json
so song lyrics, Surayt terms, Serto script, and image/table structure stay intact.
"""

from __future__ import annotations

CULTURE_NOTE_NL_REPLACEMENTS: dict[str, tuple[tuple[str, str], ...]] = {
    "cult_2_1_5": (
        ("Reisen in den Turabdin", "Reizen in Turabdin"),
        (
            "Die Aramäer/Assyrer betrachten den Turabdin als eines ihrer historischen "
            "Siedlungsgebiete. Turabdin bedeutet „Berg der Knechte (Gottes)“. Es wird "
            "angenommen, dass es auf die reiche Geschichte des Mönchtums in der Region "
            "verweist. Denn in den frühchristlichen Jahrhunderten und danach lebten hier "
            "in zahlreichen Klöstern und Einsiedeleien Tausende Mönche, die generell als "
            "cabode ܥܰܒܳܕܶܐ „Gottesdiener“ bezeichnet werden. Heute noch sind einige dieser "
            "Klöster aktiv und spielen eine große Rolle für das spirituelle Leben der "
            "Menschen, darunter sind das Mor Gabriel-Kloster in der Nähe von Midyat, das "
            "Zaʿfaran-Kloster bei Mardin und das Kloster Mor Augin im südlichen Turabdin. "
            "Trotz der geringen Niederschlagsmengen ist der Boden im Turabdin sehr "
            "fruchtbar, was erklärt, warum die meisten Menschen dort als Bauern von "
            "Landwirtschaft und Viehzucht leben.",
            "De Arameeërs/Assyriërs beschouwen Turabdin als een van hun historische "
            'woongebieden. Turabdin betekent "Berg van de dienaren (van God)". Men neemt '
            "aan dat deze naam verwijst naar de rijke geschiedenis van het monnikenwezen "
            "in de regio. In de vroegchristelijke eeuwen en daarna leefden hier namelijk "
            "in talrijke kloosters en kluizenaarswoningen duizenden monniken, die "
            'doorgaans cabode ܥܰܒܳܕܶܐ "dienaren van God" worden genoemd. Ook vandaag de '
            "dag zijn sommige van deze kloosters nog actief en spelen zij een grote rol "
            "in het spirituele leven van de mensen, waaronder het Mor Gabriel-klooster "
            "nabij Midyat, het Zaʿfaran-klooster bij Mardin en het klooster Mor Augin in "
            "het zuiden van Turabdin. Ondanks de geringe hoeveelheid neerslag is de bodem "
            "in Turabdin zeer vruchtbaar, wat verklaart waarom de meeste mensen daar als "
            "boeren leven van landbouw en veeteelt.",
        ),
        (
            "Aramäer/Assyrer, die sich in westlichen Ländern niedergelassen haben, "
            "besuchen den Turabdin, wann immer sie die Gelegenheit dazu haben. Je nach "
            "Jahreszeit sind es unterschiedliche Aktivitäten, die sie dort unternehmen "
            "können. Im Winter können sie sich drinnen",
            "Arameeërs/Assyriërs die zich in westerse landen hebben gevestigd, bezoeken "
            "Turabdin wanneer zij daar de gelegenheid voor hebben. Afhankelijk van het "
            "seizoen zijn er verschillende activiteiten die zij daar kunnen ondernemen. "
            "In de winter kunnen zij binnen",
        ),
        (
            "am Kamin unterhalten oder Geschichten hören, während sie Snacks genießen, "
            "die in der Sommersaison zubereitet und für den Winter aufbewahrt werden, "
            "wie bastiq ܒܰܣܬܝܩ, coliqe ܥܳܠܝܩܶܐ und ḥalile ܚܰܠܝܠܶܐ (siehe L.12, Kultur). "
            "Diese Wintersnacks werden alle aus Traubensirup hergestellt und für den "
            "Winter getrocknet.",
            "bij de haard praten of naar verhalen luisteren, terwijl zij genieten van "
            "tussendoortjes die in het zomerseizoen worden bereid en voor de winter "
            "worden bewaard, zoals bastiq ܒܰܣܬܝܩ, coliqe ܥܳܠܝܩܶܐ en ḥalile ܚܰܠܝܠܶܐ "
            "(zie L.12, Cultuur). Deze wintersnacks worden allemaal van druivensiroop "
            "gemaakt en voor de winter gedroogd.",
        ),
        (
            "Während der Sommersaison genießen die Besucher die vielen lokalen Obst- und "
            "Gemüsesorten wie Trauben, Granatäpfel, Feigen, Pfirsiche, frische Mandeln "
            "und vieles mehr, die sie auf den Feldern selbst pflücken können. In der "
            "Vergangenheit war der Turabdin auch für seine Weinproduktion bekannt, eine "
            "Tradition die mindestens 3000 Jahre zurückreicht. Aramäer/Assyrer im "
            "Turabdin haben diese Weintradition wieder aufleben lassen und vermarkten "
            "ihren Wein unter dem Label „Süryani Şarabı“ in der Türkei. Inzwischen ist "
            "dieser Wein sehr populär geworden und wird auch nach Europa exportiert.",
            "Tijdens het zomerseizoen genieten bezoekers van de vele lokale fruit- en "
            "groentesoorten, zoals druiven, granaatappels, vijgen, perziken, verse "
            "amandelen en nog veel meer, die zij zelf op het land kunnen plukken. In het "
            "verleden stond Turabdin ook bekend om zijn wijnproductie, een traditie die "
            "minstens 3000 jaar teruggaat. Arameeërs/Assyriërs in Turabdin hebben deze "
            "wijntraditie nieuw leven ingeblazen en verkopen hun wijn in Turkije onder "
            'het label "Süryani Şarabı". Inmiddels is deze wijn erg populair geworden '
            "en wordt hij ook naar Europa geëxporteerd.",
        ),
        (
            "Während die in Turabdin geborenen Generationen gerne ihr Geburtsdorf oder "
            "ihre Geburtsstadt besuchen und ihre Kindheitserinnerungen auffrischen, "
            "können die in der Diaspora geborenen Generationen zum ersten Mal hier mit "
            "den Grundlagen ihrer Kultur und Geschichte in Berührung kommen.",
            "Terwijl de generaties die in Turabdin zijn geboren graag hun geboortedorp "
            "of geboortestad bezoeken en jeugdherinneringen ophalen, kunnen de generaties "
            "die in de diaspora zijn geboren hier voor het eerst kennismaken met de "
            "wortels van hun cultuur en geschiedenis.",
        ),
        (
            "Zu den meistbesuchten Sehenswürdigkeiten zählen das Zaʿfaran-Kloster bei "
            "Mardin, das Mor Gabriel-Kloster bei Midyat,",
            "Tot de meest bezochte bezienswaardigheden behoren het Zaʿfaran-klooster bij "
            "Mardin, het Mor Gabriel-klooster bij Midyat,",
        ),
        (
            "die Marienkirche in Ḥaḥ und seit kurzem auch das Kloster Mor Augin auf dem "
            "Berg Izlo in der Nähe der Stadt Nusaybin (Nṣiwën ܢܨܝܘܷܢ).",
            "de Mariakerk in Ḥaḥ en sinds kort ook het klooster Mor Augin op de berg "
            "Izlo nabij de stad Nusaybin (Nṣiwën ܢܨܝܘܷܢ).",
        ),
    ),
    "cult_2_2_5": (
        ("Natur und Leben im Turabdin", "Natuur en leven in Turabdin"),
        (
            "Der Turabdin ist eine hügelige Landschaft mit heißen und trockenen Sommern "
            "und kalten Wintern. Er hat nicht viele natürliche Wasserressourcen. Der "
            "Hauptfluss ist der Tigris, der im Osten und Norden den Turabdin begrenzt. "
            "Darüber hinaus führen nur noch ein paar kleine Flüsse durchgehend Wasser, "
            "darunter ist der Ṣawro-Fluss, der in den Tigris mündet und der „Weißes "
            "Wasser“ genannte Fluss, der durch Nusaybin nach Syrien fließt und "
            "schließlich über den Khabur-Fluss in den Euphrat mündet.",
            "Turabdin is een heuvelachtig landschap met hete, droge zomers en koude "
            "winters. Het gebied heeft niet veel natuurlijke waterbronnen. De "
            "hoofdrivier is de Tigris, die Turabdin in het oosten en noorden begrenst. "
            "Daarnaast hebben slechts enkele kleine rivieren het hele jaar door water, "
            "waaronder de Ṣawro-rivier, die uitmondt in de Tigris, en de rivier die "
            '"Wit water" wordt genoemd, die via Nusaybin naar Syrië stroomt en '
            "uiteindelijk via de Khabur-rivier in de Eufraat uitmondt.",
        ),
        (
            "Heutzutage sind fast alle Häuser an die Kanalisation, Strom- und "
            "Wasserversorgung angeschlossen und mit modernen Einrichtungen in Bad und "
            "Küche ausgestattet. Landwirte sind für die Bewässerung ihrer Felder "
            "allerdings weitgehend auf Regenwasser angewiesen. Heute noch gibt es im "
            "Turabdin nur wenig Bewässerungsfeldbau.",
            "Tegenwoordig zijn bijna alle huizen aangesloten op de riolering, stroom- en "
            "watervoorziening en uitgerust met moderne voorzieningen in badkamer en "
            "keuken. Boeren zijn voor de bevloeiing van hun akkers echter grotendeels "
            "afhankelijk van regenwater. Ook vandaag de dag is er in Turabdin maar "
            "weinig geïrrigeerde landbouw.",
        ),
        (
            "Zwei Sprichwörter mit Bezug auf die Natur sind:",
            "Twee spreekwoorden over de natuur zijn:",
        ),
        (
            "Xud i hawa kurre yo ܟ݂ܘܕ ܐܝ ܗܰܘܰܐ ܟܘܪܪܶܐ ܝܐ „Er/sie ändert seine/ihre "
            "Meinung ständig“. Wörtlich heißt der Spruch: „er/sie ist wie der "
            "Nordwind“. Kennzeichnend für den Nordwind ist, dass er ständig seine "
            "Richtung ändert.",
            'Xud i hawa kurre yo ܟ݂ܘܕ ܐܝ ܗܰܘܰܐ ܟܘܪܪܶܐ ܝܐ "Hij/zij verandert voortdurend '
            'van mening". Letterlijk betekent dit gezegde: "hij/zij is als de '
            'noordenwind". Kenmerkend voor de noordenwind is dat hij steeds van richting '
            "verandert.",
        ),
        (
            "U gelo lo kofoyaš taḥt i kefo ܐܘ ܓܶܠܐ ܠܐ ܟܳܦܳܝܰܫ ܬܰܚܬ ܐܝ ܟܶܦܐ „Man kann "
            "nichts für immer geheim halten“. Wörtlich heißt das: „das Gras bleibt nicht "
            "unter dem Stein“. Das heißt dass das Gras irgendwann einmal unter dem Stein "
            "herauskommen und damit die „Wahrheit ans Licht kommen wird“.",
            "U gelo lo kofoyaš taḥt i kefo ܐܘ ܓܶܠܐ ܠܐ ܟܳܦܳܝܰܫ ܬܰܚܬ ܐܝ ܟܶܦܐ "
            '"Je kunt niets voor altijd geheim houden". Letterlijk betekent dit: "het '
            'gras blijft niet onder de steen". Dat wil zeggen dat het gras ooit onder de '
            'steen vandaan komt en zo "de waarheid aan het licht zal komen".',
        ),
        (
            "Fast jedes Dorf im Turabdin hat einen größeren Teich, der rawmoܪܰܘܡܐ "
            "genannt wird, und aus dem das Vieh getränkt wird. In der Regel haben bis "
            "in die 1980er Jahre hinein die Frauen größere Textilien mit der Hand am "
            "Teich gewaschen. Damals diente der Teich auch als natürliches Schwimmbad "
            "für die Dorfkinder und Jugendlichen, die in den wärmeren Monaten ihre Zeit "
            "am Teich verbrachten. Die meisten Häuser hatten Zisternen, in denen das "
            "Regenwasser aufgefangen und für den täglichen Verbrauch genutzt wurde. "
            "Gewaschen und gebadet wurde traditi onell samstags. Dafür mussten die Mütter "
            "das Wasser im Kessel auf offenem Feuer heizen. Das Trinkwasser wurde in der "
            "Regel aus Brunnen und Quellen außerhalb der Dörfer in Tonkrügen nach Hause "
            "transportiert. Zuhause wurde das Trinkwasser in großen Tongefäßen "
            "aufbewahrt, die an einer zentralen Stelle im Haus platziert wurden.",
            "Bijna elk dorp in Turabdin heeft een grotere vijver, die rawmo ܪܰܘܡܐ wordt "
            "genoemd en waaruit het vee te drinken krijgt. Tot in de jaren tachtig "
            "wasten de vrouwen doorgaans groter textiel met de hand bij de vijver. Destijds "
            "diende de vijver ook als natuurlijk zwembad voor de dorpskinderen en "
            "jongeren, die in de warmere maanden hun tijd bij de vijver doorbrachten. De "
            "meeste huizen hadden waterputten of cisternen waarin regenwater werd "
            "opgevangen en voor het dagelijks gebruik werd benut. Wassen en baden gebeurde "
            "traditioneel op zaterdag. Daarvoor moesten de moeders het water in een ketel "
            "op open vuur verwarmen. Drinkwater werd doorgaans in aardewerken kruiken uit "
            "putten en bronnen buiten de dorpen naar huis gedragen. Thuis werd het "
            "drinkwater bewaard in grote aardewerken vaten op een centrale plek in huis.",
        ),
    ),
    "cult_2_3_5": (
        (
            "In der westlichen Welt gehören mayko aṯat? ܡܰܝܟܐ ܐܰܬ݂ܰܬ؟ oder mayko hat? "
            "ܡܰܝܟܐ ܗܰܬ؟ „woher kommst du?“ zu den ersten Fragen, die sich "
            "Aramäer/Assyrer stellen, wenn sie sich zum ersten Mal treffen. Dabei geht "
            "es darum, herauszufinden welcher Dorfgemeinschaft, in der Regel sind es die "
            "Dörfer des Turabdin, man angehört. Traditionell hatten die Menschen in den "
            "Dörfern enge und oft familiäre Beziehungen zueinander. Diese Beziehungen "
            "werden weiterhin auch im Westen über eingetragene Dorfvereine gepflegt. "
            "Fast zu jedem Dorf im Turabdin gibt es einen Dorfverein. Diese "
            "Dorfvereine dienen der Stärkung der Identität und des "
            "Zusammengehörigkeitsgefühls im Westen und der Unterstützung in der "
            "Entwicklung der Dörfer im Turabdin.",
            "In de westerse wereld behoren mayko aṯat? ܡܰܝܟܐ ܐܰܬ݂ܰܬ؟ of mayko hat? "
            'ܡܰܝܟܐ ܗܰܬ؟ ("waar kom je vandaan?") tot de eerste vragen die '
            "Arameeërs/Assyriërs elkaar stellen wanneer zij elkaar voor het eerst "
            "ontmoeten. Daarbij gaat het erom te achterhalen bij welke "
            "dorpsgemeenschap (doorgaans een van de dorpen in Turabdin) iemand hoort. "
            "Traditioneel hadden de mensen in de dorpen hechte en vaak familiale banden "
            "met elkaar. Deze banden worden ook in het Westen nog steeds onderhouden via "
            "geregistreerde dorpsverenigingen. Voor bijna elk dorp in Turabdin bestaat "
            "er een dorpsvereniging. Deze verenigingen versterken de identiteit en het "
            "gevoel van saamhorigheid in het Westen en ondersteunen de ontwikkeling van "
            "de dorpen in Turabdin.",
        ),
        (
            "Die familiären Wurzeln in einem der Dörfer und Städte des Turabdin und die "
            "Identifikation mit diesen Orten prägen die gesellschaftliche Organisation "
            "der Aramäer/Assyrer. Die Frage nach dem historischen Ursprung dient zudem "
            "zur Bildung sozialer Netzwerke und zum Ausdruck der Sehnsucht nach der "
            "alten Heimat oder dem Geburtsort. Veranschaulichen lässt sich diese Frage "
            "anhand des weithin bekannten Liedes Mayko aṯat ܡܰܝܟܐ ܐܰܬ݂ܰܬ „Woher kommst "
            "du?“ von Marawge Aydin aus dem Jahre 1999:",
            "De familiewortels in een van de dorpen en steden van Turabdin en de "
            "identificatie met deze plaatsen bepalen de maatschappelijke organisatie van "
            "de Arameeërs/Assyriërs. De vraag naar de historische herkomst dient "
            "bovendien om sociale netwerken op te bouwen en om het verlangen naar het "
            "oude vaderland of de geboorteplaats uit te drukken. Dit wordt goed "
            "geïllustreerd door het bekende lied Mayko aṯat ܡܰܝܟܐ ܐܰܬ݂ܰܬ "
            '("Waar kom je vandaan?") van Marawge Aydin uit 1999:',
        ),
        # Fallback for records where the title replacement already ran earlier
        (
            "Die familiären Wurzeln in einem der Dörfer und Städte des Turabdin und die "
            "Identifikation mit diesen Orten prägen die gesellschaftliche Organisation "
            "der Aramäer/Assyrer. Die Frage nach dem historischen Ursprung dient zudem "
            "zur Bildung sozialer Netzwerke und zum Ausdruck der Sehnsucht nach der "
            "alten Heimat oder dem Geburtsort. Veranschaulichen lässt sich diese Frage "
            "anhand des weithin bekannten Liedes Mayko aṯat ܡܰܝܟܐ ܐܰܬ݂ܰܬ „Waar kom je "
            "vandaan?“ von Marawge Aydin aus dem Jahre 1999:",
            "De familiewortels in een van de dorpen en steden van Turabdin en de "
            "identificatie met deze plaatsen bepalen de maatschappelijke organisatie van "
            "de Arameeërs/Assyriërs. De vraag naar de historische herkomst dient "
            "bovendien om sociale netwerken op te bouwen en om het verlangen naar het "
            "oude vaderland of de geboorteplaats uit te drukken. Dit wordt goed "
            "geïllustreerd door het bekende lied Mayko aṯat ܡܰܝܟܐ ܐܰܬ݂ܰܬ "
            '("Waar kom je vandaan?") van Marawge Aydin uit 1999:',
        ),
        ("Woher kommst du?", "Waar kom je vandaan?"),
    ),
}
