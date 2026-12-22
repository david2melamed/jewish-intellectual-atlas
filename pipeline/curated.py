"""Hand-curated historical layer: centers, migrations, canonical figures, corrections.

Person keys are Sefaria topic slugs, "w:<English Wikipedia title>", or a Wikidata QID.
build_data.py fails if a key does not resolve, so nothing is silently dropped.
"""

# id | English | Hebrew | lat | lon | region | peakEra | summary | major works
_CENTERS = """
jerusalem|Jerusalem|ירושלים|31.778|35.235|Land of Israel|Modern|Seat of the Temple and the Sanhedrin until 70 CE and the enduring focus of Jewish prayer and scholarship. Ramban helped renew its community in 1267, and from the 19th century it grew into one of the largest centers of Torah study in the world.|Tosafot Yom Tov on Mishnah (studied);
yavneh|Yavneh|יבנה|31.878|34.739|Land of Israel|Tannaim|After the destruction of the Temple in 70 CE, Rabban Yochanan ben Zakkai re-established the Sanhedrin here. Under Rabban Gamliel II its sages reshaped Jewish practice for a world without the Temple.|Mishnah Eduyot
lod|Lod (Lydda)|לוד|31.951|34.888|Land of Israel|Tannaim|A leading academy town of Judea, home to Rabbi Eliezer ben Hyrcanus and Rabbi Tarfon. In the Amoraic period Rabbi Yehoshua ben Levi taught here.|
bnei-brak|Bnei Brak|בני ברק|32.084|34.834|Land of Israel|Modern|Rabbi Akiva's academy stood in ancient Bnei Brak, remembered in the Passover Haggadah. The modern city, founded in 1924, became home to the Ponevezh Yeshiva and the Chazon Ish and is a capital of the Lithuanian yeshiva world.|Chazon Ish;Kehillot Yaakov
usha|Usha|אושא|32.797|35.110|Land of Israel|Tannaim|The Sanhedrin reconvened in this Lower Galilee town after the Bar Kokhba revolt. Rabbi Akiva's surviving students, including Rabbi Yehuda bar Ilai and Rabbi Meir, renewed the study of Torah here.|
tzippori|Tzippori (Sepphoris)|ציפורי|32.753|35.279|Land of Israel|Tannaim|Chief city of the Lower Galilee, where Rabbi Yehuda HaNasi spent his last seventeen years while completing the Mishnah. It remained a seat of learning under Rabbi Chanina bar Chama.|Mishnah
beit-shearim|Beit She'arim|בית שערים|32.702|35.129|Land of Israel|Tannaim|Seat of the Sanhedrin under Rabbi Yehuda HaNasi, who was buried here. Its catacombs became a burial place for Jews of the Land of Israel and the Diaspora.|Mishnah
tiberias|Tiberias|טבריה|32.794|35.533|Land of Israel|Amoraim|The last seat of the Sanhedrin and the academy of Rabbi Yochanan, whose school produced most of the Jerusalem Talmud. In the early medieval period its Masoretes, above all the Ben Asher family, fixed the vocalized text of the Bible.|Jerusalem Talmud;Aleppo Codex Masorah
caesarea|Caesarea|קיסריה|32.500|34.892|Land of Israel|Amoraim|The Roman provincial capital was also home to an Amoraic academy led by Rabbi Abbahu, who was at ease in Greek culture and in debate with Christians. Some scholars attribute part of the Jerusalem Talmud's civil-law tractates to its sages.|
nehardea|Nehardea|נהרדעא|33.379|43.716|Babylonia|Amoraim|One of the oldest Jewish communities of Babylonia and the seat of Shmuel, master of civil law and astronomy. After its destruction in 259 CE its scholars moved on, notably to Pumbedita and Mahoza.|Babylonian Talmud
sura|Sura|סורא|31.880|44.450|Babylonia|Amoraim|Rav founded the academy of Sura around 219 CE, and Rav Ashi later led it (at nearby Mata Mechasya) in the great redaction of the Babylonian Talmud. It flourished again under the Geonim, including Rav Amram and Saadia Gaon.|Babylonian Talmud;Seder Rav Amram Gaon;Emunot veDeot
pumbedita|Pumbedita|פומבדיתא|33.350|43.780|Babylonia|Geonim|Founded by Rav Yehuda bar Yechezkel in the third century, its academy was famed for sharp dialectic under Rabbah, Rav Yosef and Abaye. It endured, later in Baghdad, until the age of Sherira and Hai Gaon.|Babylonian Talmud;Iggeret Rav Sherira Gaon
mahoza|Mahoza|מחוזא|33.090|44.580|Babylonia|Amoraim|A prosperous trading city beside Ctesiphon, home of Rava and of Rav Nachman's circle. During Rava's leadership in the fourth century it was the leading academy of Babylonia.|Babylonian Talmud
baghdad|Baghdad|בגדאד|33.315|44.366|Babylonia|Acharonim|The Geonic academies relocated to the Abbasid capital by the tenth century. In the 19th century the Ben Ish Chai made it again a leading center of Sephardic halakhah and Kabbalah.|Ben Ish Chai;Ben Yehoyada;Rav Pe'alim
damascus|Damascus|דמשק|33.513|36.292|Middle East|Acharonim|An ancient community close to the Land of Israel. Rabbi Chaim Vital spent his last decades here, and the Kabbalah of the Arizal spread from his writings.|Sha'arei Kedusha
sanaa|Sana'a|צנעא|15.354|44.207|Middle East|Acharonim|The chief city of Yemenite Jewry, which preserved ancient reading traditions and deep attachment to the Rambam. Rabbi Yihya Saleh (Maharitz) and Rabbi Yihya Qafih were among its leading scholars.|Tiklal Etz Chaim
fustat|Cairo / Fustat|קהיר / פוסטאט|30.006|31.230|Egypt & North Africa|Rishonim|Rambam wrote the Mishneh Torah and the Guide for the Perplexed here, and his descendants led Egyptian Jewry for generations. The Radbaz later led the community, and the Arizal grew up here before moving to Safed.|Mishneh Torah;Guide for the Perplexed;Radbaz Responsa
kairouan|Kairouan|קירואן|35.678|10.096|Egypt & North Africa|Geonim|The first great Torah center of the Maghreb, linked by constant correspondence with the Geonim of Babylonia. Rabbeinu Chananel and Rav Nissim Gaon wrote pioneering Talmud commentaries here in the 11th century.|Commentary of Rabbeinu Chananel;Sefer HaMafteach
fez|Fez|פאס|34.065|-4.973|Egypt & North Africa|Acharonim|A home of Hebrew grammarians and Talmudists, where the Rif taught before leaving for Spain and the Rambam's family lived for several years. After 1492 Spanish exiles made it a leading center of Moroccan rabbinic life.|Sefer HaTakkanot (Fez)
algiers|Algiers|אלג'יר|36.776|3.059|Egypt & North Africa|Rishonim|Refugees from the persecutions of 1391 made Algiers a halakhic capital. Rivash and Rashbatz (Shimon ben Tzemach Duran) served here and their responsa remain authoritative.|Rivash Responsa;Tashbetz;Magen Avot
cordoba|Córdoba|קורדובה|37.888|-4.779|Spain & Portugal|Rishonim|In the tenth century, under the patronage of Hasdai ibn Shaprut, Rabbi Moshe ben Chanoch founded an academy here that made Spain independent of Babylonia. It was the birthplace of the Rambam, whose family fled the Almohads in 1148.|
lucena|Lucena|אליסנה|37.409|-4.485|Spain & Portugal|Rishonim|Known as a "city of the Jews", its academy was led by Rabbi Yitzchak ibn Ghiyyat, the Rif and Rabbi Yosef ibn Migash. The academy closed with the Almohad conquest in the mid-12th century.|Hilchot HaRif;Chiddushei Ri Migash
toledo|Toledo|טולדו|39.863|-4.027|Spain & Portugal|Rishonim|The principal community of Castile, where the learning of Muslim Spain and Ashkenaz met. The Rosh arrived from Germany around 1305, and his son Rabbi Yaakov wrote the Arba'ah Turim here.|Piskei HaRosh;Arba'ah Turim;Yad Ramah
barcelona|Barcelona|ברצלונה|41.383|2.177|Spain & Portugal|Rishonim|Capital of Catalan scholarship, where the Rashba led the community for some four decades and wrote thousands of responsa. Ra'ah, Ritva and later the Ran belonged to its learned tradition.|Rashba Responsa;Sefer HaChinukh;Ran on the Rif
girona|Girona (Gerona)|גירונה|41.984|2.825|Spain & Portugal|Rishonim|A small Catalan community of immense influence, home of Ramban and Rabbeinu Yonah. Its circle of Kabbalists, Ezra and Azriel among them, gave Kabbalah its first major literary form in Spain.|Ramban on Torah;Sha'arei Teshuvah;Sha'ar HaShoel
zaragoza|Zaragoza|סרגוסה|41.649|-0.889|Spain & Portugal|Rishonim|Capital of Aragon and home of philosophers and halakhists. Bachya ibn Pekuda is associated with the city, and Rabbi Hasdai Crescas led the Jews of Aragon from here after 1391.|Chovot HaLevavot;Or Hashem
lisbon|Lisbon|ליסבון|38.722|-9.139|Spain & Portugal|Rishonim|Birthplace of Don Isaac Abarbanel and an early center of Hebrew printing. The forced conversion of 1497 ended open Jewish life and scattered its scholars around the Mediterranean.|
narbonne|Narbonne|נרבונה|43.184|3.003|France & Provence|Rishonim|One of the earliest centers of Torah in Provence, home of Rabbi Moshe HaDarshan and Rabbi Avraham ben Yitzchak (author of the Eshkol). The Kimchi family of grammarians and commentators worked here.|Sefer HaEshkol;Radak on Tanakh
lunel|Lunel|לוניל|43.674|4.135|France & Provence|Rishonim|The "sages of Lunel" corresponded with the Rambam, and Shmuel ibn Tibbon translated his Guide into Hebrew. The town was a meeting point of Talmud, philosophy and early Kabbalah.|Hebrew Guide for the Perplexed;Sefer HaManhig
posquieres|Posquières (Vauvert)|פושקיירה|43.694|4.277|France & Provence|Rishonim|Seat of the academy of the Raavad, critic of the Rif and the Rambam. His son Isaac the Blind was among the first known Kabbalists.|Hasagot HaRaavad;Baalei HaNefesh
perpignan|Perpignan|פרפיניאן|42.698|2.895|France & Provence|Rishonim|Home of Rabbi Menachem HaMeiri, whose Beit HaBechirah is among the most lucid of all Talmud commentaries. The city was caught up in the great controversy over philosophy of 1303-1306.|Beit HaBechirah
troyes|Troyes|טרואה|48.297|4.074|France & Provence|Rishonim|Here in Champagne Rashi taught and wrote the commentaries that opened the Bible and Talmud to every generation since. His sons-in-law and grandsons began the movement of the Tosafists.|Rashi on Tanakh;Rashi on Talmud
ramerupt|Ramerupt|רמרו|48.517|4.293|France & Provence|Rishonim|A village in Champagne which was home to Rashbam and Rabbeinu Tam. In the 12th century it was a leading center of the French Tosafists.|Rashbam on Torah;Sefer HaYashar
paris|Paris|פריז|48.857|2.352|France & Provence|Rishonim|The academy of Rabbi Yechiel of Paris defended the Talmud in the Disputation of 1240, before the burning of its manuscripts. The city became a center of Jewish learning again in modern times.|
mainz|Mainz|מגנצא|50.000|8.271|Ashkenaz (Germany)|Rishonim|The first great academy of Ashkenaz, led by Rabbeinu Gershom, "Light of the Exile". With Speyer and Worms it formed the ShUM communities, devastated in the First Crusade of 1096.|Takkanot Rabbeinu Gershom;Sefer Maharil
worms|Worms|וורמייזא|49.632|8.365|Ashkenaz (Germany)|Rishonim|One of the three ShUM cities, where Rashi studied as a young man. Rabbi Elazar of Worms, author of the Rokeach, was a leader of the German Pietists.|Sefer HaRokeach
speyer|Speyer|שפיירא|49.317|8.431|Ashkenaz (Germany)|Rishonim|The third ShUM community, founded in 1084 with a charter from its bishop. It was the early home of the Kalonymus family and the German Pietists.|
regensburg|Regensburg|רגנסבורג|49.013|12.102|Ashkenaz (Germany)|Rishonim|One of the major communities of medieval Bavaria. Rabbi Yehuda HeChasid settled here and led the movement of the German Pietists.|Sefer Chasidim
rothenburg|Rothenburg ob der Tauber|רוטנבורג|49.377|10.179|Ashkenaz (Germany)|Rishonim|Seat of Rabbi Meir of Rothenburg, the foremost authority of 13th-century Ashkenaz. His students, the Rosh and the Mordechai among them, carried his teaching across Europe.|Maharam of Rothenburg Responsa
vienna|Vienna|וינה|48.208|16.373|Central Europe|Rishonim|Rabbi Yitzchak Or Zarua taught here in the 13th century, and nearby Wiener Neustadt was home to the Terumat HaDeshen. It became a refuge for rabbis and Chasidic courts around the First World War.|Or Zarua
frankfurt|Frankfurt am Main|פרנקפורט|50.111|8.682|Ashkenaz (Germany)|Acharonim|A leading community of Germany for centuries, home of the Pnei Yehoshua and the Haflaah. In the 19th century Rabbi Samson Raphael Hirsch made it a model of Orthodoxy engaged with modern culture.|Pnei Yehoshua;Haflaah;Hirsch on Torah
altona|Hamburg-Altona|המבורג־אלטונה|53.550|9.945|Ashkenaz (Germany)|Acharonim|The united communities of Altona, Hamburg and Wandsbek were led by the Chacham Tzvi and Rabbi Yonatan Eybeschutz. Rabbi Yaakov Emden ran his own press here.|Mor uKetziah;Urim VeTumim
berlin|Berlin|ברלין|52.520|13.405|Ashkenaz (Germany)|Acharonim|A center of the Haskalah and of the academic study of Judaism, as well as of the Orthodox Hildesheimer Rabbinical Seminary. Rabbis David Zvi Hoffmann and Yechiel Yaakov Weinberg taught there.|Melamed Leho'il;Seridei Esh
prague|Prague|פראג|50.088|14.420|Central Europe|Acharonim|A great community of Bohemia, home to the Maharal, the Kli Yakar and Rabbi Yom Tov Lipmann Heller. In the 18th century Rabbi Yechezkel Landau, the Noda BiYehuda, was among the leading authorities of Europe.|Gur Aryeh;Kli Yakar;Tosafot Yom Tov;Noda BiYehuda
pressburg|Pressburg (Bratislava)|פרשבורג|48.144|17.110|Central Europe|Acharonim|The Chatam Sofer led the city from 1806 and founded what became the largest yeshiva in Central Europe. It shaped Hungarian Orthodoxy until the Holocaust and was re-established in Jerusalem.|Chatam Sofer Responsa;Ketav Sofer
krakow|Kraków|קרקוב|50.062|19.937|Poland & Galicia|Acharonim|The Rema's glosses made the Shulchan Aruch binding on Ashkenaz as well as Sepharad. The Bach, the Megaleh Amukot and Tosafot Yom Tov also served here, in one of Poland's greatest communities.|Rema on Shulchan Aruch;Bayit Chadash;Megaleh Amukot
lublin|Lublin|לובלין|51.248|22.568|Poland & Galicia|Acharonim|Rabbi Shalom Shachna's yeshiva helped found Polish Talmudic scholarship, and Maharshal and Maharam taught here. It was later home to the Chozeh and, from 1930, to Yeshivat Chachmei Lublin.|Yam Shel Shlomo;Maharam Lublin;Pri Tzaddik
poznan|Poznań (Posen)|פוזנא|52.408|16.934|Poland & Galicia|Acharonim|The oldest great community of Greater Poland. Rabbi Akiva Eiger, whose glosses are printed in nearly every Talmud, led it from 1815 to 1837.|Rabbi Akiva Eiger Responsa;Gilyon HaShas
lviv|Lviv (Lemberg)|לבוב|49.840|24.030|Poland & Galicia|Acharonim|Chief city of Galician Jewry, home of the Taz and later the Pnei Yehoshua. In the 19th century Rabbi Yosef Shaul Nathanson was a leading authority on Jewish law.|Turei Zahav;Shoel uMeshiv
brody|Brody|ברודי|50.083|25.150|Poland & Galicia|Acharonim|A trading city famed for its kloiz of scholars and Kabbalists. Rabbi Ephraim Zalman Margolios and Rabbi Shlomo Kluger led its 19th-century scholarship.|Beit Ephraim;Chochmat Shlomo
warsaw|Warsaw|ורשה|52.230|21.011|Poland & Galicia|Modern|By the early 20th century the largest Jewish community in Europe, with Chasidic courts, yeshivot and Hebrew publishing. The sermons of the Piaseczner Rebbe, hidden in its ghetto, are a testament of faith under destruction.|Esh Kodesh;Chemdat Shlomo
lizhensk|Lizhensk (Leżajsk)|ליז'נסק|50.263|22.419|Poland & Galicia|Acharonim|Home of Rabbi Elimelech of Lizhensk, under whom Chasidism spread through Galicia and Poland. His grave remains a major place of pilgrimage.|Noam Elimelech
medzhybizh|Medzhybizh|מז'יבוז'|49.437|27.409|Ukraine & Chasidic East|Acharonim|The Baal Shem Tov settled here around 1740 and the Chasidic movement spread outward from it. His great-grandson Rabbi Nachman was born in the town.|Degel Machaneh Ephraim
mezeritch|Mezeritch (Mezhirichi)|מזריטש|50.669|26.879|Ukraine & Chasidic East|Acharonim|From here Dov Ber, the Maggid, turned the Baal Shem Tov's teaching into an organized movement. His students carried Chasidism to Poland, Lithuania and White Russia.|Maggid Devarav LeYaakov
breslov|Breslov (Bratslav)|ברסלב|48.826|28.947|Ukraine & Chasidic East|Acharonim|Rabbi Nachman taught here from 1802 to 1810, before his last months in Uman. Rabbi Natan preserved and printed his teachings and tales.|Likutei Moharan;Sippurei Maasiyot
lubavitch|Lubavitch|ליובאוויטש|54.837|30.957|Lithuania & Belarus|Acharonim|Seat of the Chabad movement from 1813 to 1915. Its rebbes developed the intellectual Chasidism of Rabbi Shneur Zalman of Liadi.|Tzemach Tzedek;Derech Mitzvotecha
vilna|Vilna (Vilnius)|וילנא|54.687|25.280|Lithuania & Belarus|Acharonim|The "Jerusalem of Lithuania", home of the Vilna Gaon, whose exacting textual study transformed Lithuanian learning. The Romm press produced the standard edition of the Talmud here.|Biur HaGra;Vilna Shas;Chayei Adam
volozhin|Volozhin|וולוז'ין|54.089|26.527|Lithuania & Belarus|Acharonim|Founded by Rabbi Chaim of Volozhin around 1803, Etz Chaim became the mother of the modern yeshivot. The Netziv and Rabbi Chaim Soloveitchik taught here before its closure in 1892.|Nefesh HaChaim;Ha'amek Davar;Beit HaLevi
brisk|Brisk (Brest)|בריסק|52.098|23.694|Lithuania & Belarus|Acharonim|Home of the Soloveitchik dynasty and of the "Brisker method" of conceptual Talmud study. In earlier centuries the Maharshal and the Bach also served as its rabbis.|Chiddushei Rabbeinu Chaim HaLevi;Beit HaLevi
kovno|Kovno & Slabodka (Kaunas)|קובנה־סלבודקה|54.899|23.904|Lithuania & Belarus|Acharonim|Rabbi Yitzchak Elchanan Spektor made Kovno a center of halakhic decision. Across the river the Slabodka Yeshiva of Nosson Tzvi Finkel trained founders of yeshivot in America and Israel.|Ein Yitzchak;Dvar Avraham;Ohr HaTzafun
mir|Mir|מיר|53.454|26.473|Lithuania & Belarus|Acharonim|Its yeshiva, founded in 1815, was among the great academies of Eastern Europe. It escaped almost intact to Shanghai in the Second World War and continues in Jerusalem and Brooklyn.|Da'at Torah
radin|Radin (Radun)|ראדין|54.053|25.000|Lithuania & Belarus|Acharonim|This small town became known throughout the Jewish world as the home of the Chofetz Chaim. Its yeshiva, founded in 1869, drew students from across Eastern Europe.|Mishnah Berurah;Chafetz Chaim;Shemirat HaLashon
novardok|Novardok (Navahrudak)|נובהרדוק|53.597|25.825|Lithuania & Belarus|Acharonim|Rabbi Yechiel Michel Epstein wrote the Aruch HaShulchan as rabbi of this town. Rabbi Yosef Yozel Horowitz founded here the most radical school of the Musar movement.|Aruch HaShulchan;Madreigat HaAdam
dvinsk|Dvinsk (Daugavpils)|דווינסק|55.875|26.536|Lithuania & Belarus|Acharonim|For four decades two giants served side by side here: Rabbi Meir Simcha, author of the Or Sameach, and the Rogatchover Gaon.|Or Sameach;Meshech Chochmah;Tzafnat Paneach
safed|Safed (Tzfat)|צפת|32.965|35.496|Land of Israel|Acharonim|After the expulsion from Spain, Safed became the capital of Kabbalah and halakhah in the 16th century. Rabbi Yosef Karo wrote the Shulchan Aruch here while Ramak and the Arizal reshaped Jewish mysticism.|Shulchan Aruch;Pardes Rimonim;Etz Chaim;Lecha Dodi
hebron|Hebron|חברון|31.530|35.095|Land of Israel|Acharonim|City of the Patriarchs, home to Kabbalists such as Rabbi Avraham Azulai and Rabbi Eliyahu de Vidas. The Slabodka Yeshiva opened a branch here in 1924, moving to Jerusalem after the massacre of 1929.|Chesed LeAvraham;Reshit Chochmah
tel-aviv|Tel Aviv-Jaffa|תל אביב־יפו|32.070|34.774|Land of Israel|Modern|Rav Kook became rabbi of Jaffa in 1904, before the founding of Tel Aviv. The city later had major chief rabbis, including Rabbis Uziel, Amiel and Goren.|
istanbul|Constantinople (Istanbul)|קושטא|41.013|28.955|Ottoman & Balkans|Acharonim|Its Romaniote community was transformed by Iberian exiles after 1492, and Hebrew printing began here soon after. Rabbi Eliyahu Mizrachi and Rabbi Yehuda Rosanes were among its leading scholars.|Mizrachi on Rashi;Mishneh LaMelech;Me'am Lo'ez
salonika|Salonika (Thessaloniki)|סלוניקי|40.640|22.944|Ottoman & Balkans|Acharonim|A majority-Jewish city for much of its Ottoman history, organized by congregations of exiles from Spain, Portugal and Italy. The Maharashdam and the Lechem Mishneh wrote here.|Ein Yaakov;Maharashdam Responsa;Lechem Mishneh
izmir|Izmir (Smyrna)|איזמיר|38.419|27.129|Ottoman & Balkans|Acharonim|A major Ottoman Sephardic community from the 17th century, with an active Hebrew press. Rabbi Chaim Palagi was its most prolific 19th-century authority.|Kaf HaChayim (Palagi);Shevet Musar
rome|Rome|רומא|41.893|12.483|Italy|Rishonim|The oldest continuous Jewish community in Europe. Rabbi Natan ben Yechiel compiled the Arukh, the great dictionary of the Talmud, here around 1101.|Sefer HeArukh;Shibbolei HaLeket
venice|Venice|ונציה|45.438|12.336|Italy|Acharonim|The capital of early Hebrew printing: Daniel Bomberg's press issued the first complete Talmud and set its page layout. Rabbi Leon of Modena was the best-known voice of its ghetto.|Bomberg Talmud;Mikraot Gedolot
padua|Padua|פדובה|45.407|11.876|Italy|Acharonim|A university city whose yeshiva was led by Rabbi Meir Katzenellenbogen. The Ramchal was born and taught here, and Shadal later taught at its rabbinical college.|Maharam Padua Responsa;Shadal on Torah
livorno|Livorno|ליוורנו|43.550|10.310|Italy|Acharonim|A free port with a flourishing Sephardic community and the leading Hebrew press for the Mediterranean world. The Chida settled here for his last decades.|Shem HaGedolim;Birkei Yosef
amsterdam|Amsterdam|אמסטרדם|52.367|4.904|Western Europe|Acharonim|Former conversos built the great Portuguese community here from about 1600, with the Ets Haim seminary and library. The city was the printing capital of the Jewish world in the 17th and 18th centuries.|Mesillat Yesharim;Nishmat Chaim
london|London|לונדון|51.507|-0.128|Western Europe|Modern|Jews were readmitted in 1656, and the city became the seat of the British Chief Rabbinate and the Spanish and Portuguese community. Rabbi Jonathan Sacks was its most widely read modern voice.|Covenant and Conversation;Soncino Talmud
new-york|New York|ניו יורק|40.713|-73.975|North America|Modern|The largest Jewish city of the Diaspora, home to Yeshiva University, the Jewish Theological Seminary, great Lithuanian yeshivot and Chasidic courts. Rabbi Moshe Feinstein and the Lubavitcher Rebbe addressed the Jewish world from here.|Igrot Moshe;Likkutei Sichot
lakewood|Lakewood|לייקווד|40.096|-74.218|North America|Modern|Rabbi Aharon Kotler founded Beth Medrash Govoha here in 1943 on the model of the Lithuanian yeshivot. It grew into the largest yeshiva in North America.|Mishnat Rabbi Aharon
boston|Boston|בוסטון|42.350|-71.090|North America|Modern|Rabbi Joseph B. Soloveitchik settled here in 1932 and founded the Maimonides School in 1937. His home remained here throughout his decades of teaching in New York.|Halakhic Man;The Lonely Man of Faith
""".strip()

CENTERS = []
for _l in _CENTERS.splitlines():
    _i, _e, _h, _la, _lo, _r, _p, _s, _w = _l.split("|")
    CENTERS.append(dict(id=_i, en=_e, he=_h, lat=float(_la), lon=float(_lo), region=_r, peakEra=_p, summary=_s,
                        majorWorks=[w for w in _w.split(";") if w and "(studied)" not in w]))
for _c in CENTERS:
    if _c["id"] == "jerusalem":
        _c["majorWorks"] = ["Bartenura on Mishnah", "Even HaEzel", "Orot", "Yabia Omer", "Tzitz Eliezer"]

# from, to, era, year, label
MIGRATIONS = [
    ("jerusalem", "yavneh", "Tannaim", 70, "After the Temple's destruction, Rabban Yochanan ben Zakkai re-establishes the Sanhedrin at Yavneh"),
    ("yavneh", "usha", "Tannaim", 140, "After the Bar Kokhba revolt, Torah leadership moves from Judea to the Galilee"),
    ("usha", "beit-shearim", "Tannaim", 170, "The Sanhedrin moves with Rabbi Yehuda HaNasi to Beit She'arim"),
    ("beit-shearim", "tzippori", "Tannaim", 200, "Rabbi Yehuda HaNasi completes the Mishnah in Tzippori"),
    ("tzippori", "tiberias", "Amoraim", 235, "The patriarchate and Rabbi Yochanan's academy settle in Tiberias"),
    ("tzippori", "sura", "Amoraim", 219, "Rav brings the Mishnah to Babylonia and founds the academy of Sura"),
    ("nehardea", "pumbedita", "Amoraim", 259, "After Nehardea is destroyed, Rav Yehuda's academy rises at Pumbedita"),
    ("pumbedita", "mahoza", "Amoraim", 338, "Scholars gather around Rava at Mahoza"),
    ("pumbedita", "baghdad", "Geonim", 890, "The Geonic academies move to the Abbasid capital"),
    ("fustat", "sura", "Geonim", 928, "Egyptian-born Saadia is appointed Gaon of Sura"),
    ("sura", "kairouan", "Geonim", 960, "Geonic learning takes root in North Africa"),
    ("sura", "cordoba", "Geonim", 960, "Rabbi Moshe ben Chanoch's academy in Córdoba makes Spain a center of its own"),
    ("fez", "lucena", "Rishonim", 1088, "The Rif flees North Africa and leads the academy of Lucena"),
    ("rome", "mainz", "Rishonim", 950, "Italian families such as the Kalonymides carry learning to the Rhineland"),
    ("mainz", "troyes", "Rishonim", 1065, "Rashi returns from the Rhineland academies to teach in Champagne"),
    ("worms", "troyes", "Rishonim", 1070, "Rhineland traditions shape Rashi's commentaries"),
    ("troyes", "ramerupt", "Rishonim", 1110, "Rashi's grandsons lead the Tosafists"),
    ("cordoba", "fez", "Rishonim", 1160, "Fleeing the Almohads, the Rambam's family reaches Fez"),
    ("fez", "fustat", "Rishonim", 1168, "The Rambam settles in Egypt, after a visit to the Land of Israel"),
    ("lucena", "toledo", "Rishonim", 1148, "The Almohad conquest pushes Andalusian scholarship north to Toledo"),
    ("cordoba", "lunel", "Rishonim", 1150, "Andalusian translators and grammarians settle in Provence"),
    ("posquieres", "girona", "Rishonim", 1210, "Provençal Kabbalah reaches the circle of Girona"),
    ("girona", "jerusalem", "Rishonim", 1267, "After the Barcelona Disputation, Ramban goes up to the Land of Israel"),
    ("rothenburg", "toledo", "Rishonim", 1305, "The Rosh brings Ashkenazic learning to Spain"),
    ("barcelona", "algiers", "Rishonim", 1391, "After the massacres of 1391, Rivash and Rashbatz settle in Algiers"),
    ("regensburg", "krakow", "Rishonim", 1470, "Persecution and expulsions drive Ashkenazic Jewry toward Poland"),
    ("toledo", "istanbul", "Acharonim", 1492, "Exiles from Spain rebuild in the Ottoman Empire"),
    ("toledo", "fez", "Acharonim", 1492, "Castilian exiles settle in Morocco"),
    ("toledo", "salonika", "Acharonim", 1492, "Spanish congregations make Salonika a Sephardic metropolis"),
    ("lisbon", "amsterdam", "Acharonim", 1600, "Portuguese conversos return to open Judaism in Amsterdam"),
    ("istanbul", "safed", "Acharonim", 1536, "Rabbi Yosef Karo and other scholars from the Ottoman lands gather in Safed"),
    ("fustat", "safed", "Acharonim", 1570, "The Arizal comes from Egypt and transforms Kabbalah"),
    ("prague", "krakow", "Acharonim", 1500, "Rabbi Yaakov Pollak brings the method of pilpul to Poland"),
    ("krakow", "lublin", "Acharonim", 1515, "Rabbi Shalom Shachna makes Lublin a capital of Talmud study"),
    ("krakow", "vilna", "Acharonim", 1600, "Polish scholarship spreads into Lithuania"),
    ("safed", "damascus", "Acharonim", 1598, "Rabbi Chaim Vital carries the Arizal's teachings to Damascus"),
    ("safed", "venice", "Acharonim", 1590, "Lurianic Kabbalah reaches Italy and Europe"),
    ("lviv", "altona", "Acharonim", 1660, "After the massacres of 1648-49, Polish scholars move west"),
    ("medzhybizh", "mezeritch", "Acharonim", 1760, "The Maggid succeeds the Baal Shem Tov"),
    ("mezeritch", "lizhensk", "Acharonim", 1772, "The Maggid's students carry Chasidism to Galicia and Poland"),
    ("mezeritch", "lubavitch", "Acharonim", 1813, "Chabad Chasidism takes root in White Russia"),
    ("vilna", "volozhin", "Acharonim", 1803, "The Vilna Gaon's student founds the mother of the modern yeshivot"),
    ("vilna", "safed", "Acharonim", 1808, "Students of the Vilna Gaon settle in the Galilee, and later in Jerusalem"),
    ("frankfurt", "pressburg", "Acharonim", 1806, "The Frankfurt-born Chatam Sofer founds the Pressburg Yeshiva"),
    ("volozhin", "brisk", "Acharonim", 1892, "When Volozhin closes, Rabbi Chaim's method continues in Brisk"),
    ("kovno", "hebron", "Modern", 1924, "The Slabodka Yeshiva opens in Hebron"),
    ("brisk", "jerusalem", "Modern", 1941, "The Brisker Rav re-establishes his school in Jerusalem"),
    ("berlin", "boston", "Modern", 1932, "Rabbi Joseph B. Soloveitchik settles in Boston"),
    ("kovno", "lakewood", "Modern", 1943, "Rabbi Aharon Kotler replants the Lithuanian yeshiva in America"),
    ("mir", "jerusalem", "Modern", 1944, "The Mir Yeshiva is established in Jerusalem"),
    ("vilna", "bnei-brak", "Modern", 1933, "The Chazon Ish settles in Bnei Brak"),
    ("warsaw", "new-york", "Modern", 1940, "The Lubavitcher Rebbe and other leaders escape to New York"),
    ("pressburg", "jerusalem", "Modern", 1939, "The Pressburg Yeshiva is re-established in Jerusalem"),
    ("baghdad", "jerusalem", "Modern", 1951, "Iraqi Jewry leaves for Israel"),
    ("fez", "jerusalem", "Modern", 1956, "Moroccan Jewry brings its rabbinic heritage to Israel"),
]

# Extra gazetteer entries: label -> (en, he, lat, lon). Used where only a region is known, and for
# ancient or oddly spelled places. Region points are labelled as regions, never as a city.
PLACES = {
    "Czernowitz": ("Czernowitz (Chernivtsi)", "צ'רנוביץ", 48.292, 25.935),
    "Northern France": ("Northern France", "צפון צרפת", 48.60, 3.60), "Kalat Hammad": ("Qal'at Bani Hammad", "קלעת חמאד", 35.818, 4.787),
    "Gorizia": ("Gorizia", "גוריציה", 45.941, 13.622), "Naples": ("Naples", "נאפולי", 40.852, 14.268),
    "Marvejols": ("Marvejols (Marvège)", "מרוויש", 44.554, 3.291), "Zbarazh": ("Zbarazh", "זבאריז'", 49.667, 25.778),
    "Alba Iulia": ("Alba Iulia (Karlsburg)", "קרלסבורג", 46.067, 23.570), "Zhytomyr": ("Zhytomyr", "ז'יטומיר", 50.255, 28.658),
    "Homel": ("Homel (Gomel)", "הומל", 52.434, 30.975), "Korets": ("Koretz (Korets)", "קוריץ", 50.617, 27.167),
    "Nuremberg": ("Nuremberg", "נירנברג", 49.454, 11.077), "Krotoschin": ("Krotoschin (Krotoszyn)", "קרוטושין", 51.697, 17.437),
    "Skokie": ("Skokie", "סקוקי", 42.033, -87.733),
    "Rozhniativ": ("Rozhniativ", "רוז'ניאטוב", 48.938, 24.158), "Seville": ("Seville", "סביליה", 37.389, -5.984),
    "Bologna": ("Bologna", "בולוניה", 44.494, 11.343), "Catalonia": ("Catalonia", "קטלוניה", 41.60, 1.60),
    "Bucharest": ("Bucharest", "בוקרשט", 44.433, 26.104), "Pinsk": ("Pinsk", "פינסק", 52.115, 26.103),
    "Szydłowiec": ("Szydłowiec", "שידלובצה", 51.227, 20.860), "Frankfurt (Oder)": ("Frankfurt (Oder)", "פרנקפורט על האודר", 52.342, 14.552),
    "Guadalajara": ("Guadalajara", "גוואדלחרה", 40.633, -3.167), "Gdańsk": ("Danzig (Gdańsk)", "דנציג", 54.352, 18.647),
    "Leszno": ("Lissa (Leszno)", "ליסא", 51.843, 16.575), "Königsberg": ("Königsberg", "קניגסברג", 54.710, 20.510),
    "aleppo": ("Aleppo", "חלב", 36.202, 37.134),
    "alexandria": ("Alexandria", "אלכסנדריה", 31.200, 29.919),
    "djerba": ("Djerba", "ג'רבה", 33.808, 10.858),
    "granada": ("Granada", "גרנדה", 37.177, -3.599),
    "wroclaw": ("Breslau (Wrocław)", "ברסלאו", 51.107, 17.038),
    "nikolsburg": ("Nikolsburg (Mikulov)", "ניקלשבורג", 48.806, 16.638),
    "budapest": ("Budapest", "בודפשט", 47.498, 19.040),
    "ger": ("Ger (Góra Kalwaria)", "גור", 51.979, 21.216),
    "berdychiv": ("Berditchev", "ברדיטשוב", 49.899, 28.602),
    "telz": ("Telz (Telšiai)", "טלז", 55.984, 22.247),
    "mantua": ("Mantua", "מנטובה", 45.156, 10.791),
    "Judea": ("Judea", "יהודה", 31.70, 35.05), "Galilee": ("Galilee", "הגליל", 32.85, 35.35),
    "Babylonia": ("Babylonia", "בבל", 32.54, 44.42), "Nisibis": ("Nisibis", "נציבין", 37.07, 41.215),
    "Sikhnin": ("Sikhnin", "סכנין", 32.864, 35.297), "Peki'in": ("Peki'in", "פקיעין", 32.974, 35.332),
    "Naresh": ("Naresh", "נרש", 32.30, 44.48), "Kafri": ("Kafri", "כפרי", 31.95, 44.40),
    "Gimzo": ("Gimzo", "גמזו", 31.931, 34.945), "Emmaus": ("Emmaus", "אמאוס", 31.839, 34.989),
    "Kfar Aziz": ("Kfar Aziz", "כפר עזיז", 31.46, 35.10), "Arraba": ("Arraba", "ערב", 32.851, 35.339),
    "Dampierre": ("Dampierre", "דנפיר", 48.55, 4.37), "Sens": ("Sens", "שאנץ", 48.197, 3.283),
    "Provence": ("Provence", "פרובנס", 43.70, 4.40), "Languedoc": ("Languedoc", "פרובנס", 43.61, 3.88),
    "Evreux": ("Évreux", "איוורא", 49.024, 1.151), "Coucy": ("Coucy", "קוצי", 49.522, 3.322),
    "Corbeil": ("Corbeil", "קורביל", 48.614, 2.482), "Vitry": ("Vitry-en-Perthois", "ויטרי", 48.747, 4.633),
    "Dreux": ("Dreux", "דרוש", 48.736, 1.366), "Radomsk": ("Radomsko", "רדומסק", 51.067, 19.445),
    "Kotzk": ("Kotzk (Kock)", "קוצק", 51.642, 22.447), "Tykocin": ("Tykocin", "טיקטין", 53.206, 22.775),
    "Piaseczno": ("Piaseczno", "פיאסצנה", 52.081, 21.024), "Vizhnitz": ("Vizhnitz", "ויז'ניץ", 48.248, 25.192),
    "Polonne": ("Polonne", "פולנאה", 50.122, 27.507), "Lyady": ("Liadi", "ליאדי", 54.600, 31.180),
    "Sudilkov": ("Sudilkov", "סדילקוב", 50.170, 27.130), "Anipoli": ("Hannopil (Anipoli)", "אניפולי", 50.483, 26.717),
    "Kelm": ("Kelm (Kelmė)", "קלם", 55.633, 22.933), "Salant": ("Salant (Salantai)", "סלנט", 56.060, 21.570),
    "Kamenitz": ("Kamenitz", "קמניץ", 52.402, 23.819), "Baranovich": ("Baranovich", "ברנוביץ'", 53.133, 26.017),
    "Grodno": ("Grodno", "גרודנה", 53.678, 23.830), "Ponevezh": ("Ponevezh (Panevėžys)", "פוניבז'", 55.733, 24.350),
    "Baltimore": ("Baltimore", "בולטימור", 39.290, -76.612), "Alon Shvut": ("Alon Shvut", "אלון שבות", 31.655, 35.128),
    "Montreux": ("Montreux", "מונטרה", 46.431, 6.910), "Ostroh": ("Ostroh (Ostrog)", "אוסטרהא", 50.329, 26.514),
    "Wiener Neustadt": ("Wiener Neustadt", "וינר נוישטט", 47.813, 16.243),
    "Marrakesh": ("Marrakesh", "מרקש", 31.629, -7.981), "Tudela": ("Tudela", "טודלה", 42.063, -1.607),
    "Bagnols": ("Bagnols-sur-Cèze", "באניול", 44.162, 4.620), "Huesca": ("Huesca", "ואסקה", 42.136, -0.409),
    "Acre": ("Acre (Akko)", "עכו", 32.928, 35.076), "Teveria": ("Tiberias", "טבריה", 32.794, 35.533),
    "Izbica": ("Izbica", "איז'ביצא", 50.888, 23.158), "Stryi": ("Stryi", "סטרי", 49.262, 23.856),
    "Leipnik": ("Leipnik (Lipník)", "ליפניק", 49.527, 17.586), "Troki": ("Trakai", "טרוקי", 54.638, 24.934),
    "Tunis": ("Tunis", "תוניס", 36.806, 10.181), "Tripoli": ("Tripoli", "טריפולי", 32.887, 13.191),
    "Shklow": ("Shklov", "שקלוב", 54.213, 30.286), "Dessau": ("Dessau", "דסאו", 51.831, 12.243),
    "Bertinoro": ("Bertinoro", "ברטינורו", 44.149, 12.134), "Kalisz": ("Kalisz", "קאליש", 51.761, 18.091),
}
# Sefaria place strings -> center id or gazetteer key
PLACE_ALIASES = {
    "Middle-Age Egypt": "fustat", "Talmudic Babylon": "Babylonia", "Ancient Babylonian Empire": "Babylonia",
    "Daugavpils / Dvinsk": "dvinsk", "Izmir / Smyrna": "izmir", "Smyrna": "izmir", "Posen": "poznan",
    "Poznań": "poznan", "Salonica / Thessaloniki": "salonika", "Saloniki": "salonika", "Salonika": "salonika",
    "Constantinople": "istanbul", "Istanbul": "istanbul", "Lemberg": "lviv", "Lviv": "lviv", "Breslau": "wroclaw",
    "Wrocław": "wroclaw", "Kovno": "kovno", "Kaunaus": "kovno", "Kracow": "krakow", "Cracow": "krakow", "Krakow": "krakow",
    "Girona": "girona", "Gerona": "girona", "Saragossa": "zaragoza", "Fes": "fez", "Fez": "fez", "Fustat": "fustat",
    "Cairo": "fustat", "Qayrwan (Kairouan)": "kairouan", "Kairouan": "kairouan", "Valozhyn": "volozhin", "Raduń": "radin",
    "Radun": "radin", "Pressburg": "pressburg", "Navahrudak (Novogrudok )": "novardok", "Navahrudak": "novardok",
    "Brest": "brisk", "Brest-Litovsk": "brisk", "Vilna": "vilna", "Altona": "altona", "Hamburg": "altona",
    "Medzhybizh": "medzhybizh", "Międzybóż": "medzhybizh", "Berdychiv": "berdychiv", "Leżajsk": "lizhensk",
    "Góra Kalwaria": "ger", "Bratslav": "breslov", "Lubavitch": "lubavitch", "Safed": "safed", "Jerusalem": "jerusalem",
    "Frankfurt am Main": "frankfurt", "Frankurt au Main": "frankfurt", "Frankfurt": "frankfurt", "Cordoba": "cordoba",
    "Akko": "Acre", "Acre": "Acre", "Kotzk": "Kotzk", "Radomskom": "Radomsk", "Italy, Jerusalem, Hebron": "hebron",
    "Spain; Fes, Morocco; Acre, Israel; Fustat, Egypt": "fustat", "Mainz, Germany; Metz, France": "mainz",
    "New York": "new-york", "Brooklyn": "new-york", "Shklow": "Shklow", "Ratisbon": "regensburg", "Regensburg": "regensburg",
    "Provence, France": "Provence", "Provence": "Provence", "Kalingrad": "Königsberg", "Koenigsberg": "Königsberg",
    "Kaliningrad / Königsberg": "Königsberg", "Danzig / Gdańsk": "Gdańsk", "Lodz": "Łódź", "Liozna": "Liozna",
    "Bertinoro": "Bertinoro", "Tolosa": "Toulouse", "Firenze": "Florence", "Hebron": "hebron", "Sale": "Salé",
    "Waitzen": "Vác", "Ungvar": "Uzhhorod", "Klausenburg": "Cluj-Napoca", "Tiberias": "tiberias", "Sura": "sura",
    "Baghdad": "baghdad", "Sana'a": "sanaa", "Rome": "rome", "Tripoli": "Tripoli", "Dessau": "Dessau", "Leszno": "Leszno",
    "Ostroh": "Ostroh", "Izbica": "Izbica", "Stryj": "Stryi", "Stryi": "Stryi", "Kalisz": "Kalisz", "Shushan": "Babylonia",
    "Alexandria": "alexandria", "Second Temple Judea": "Judea", "Judea/Israel": "Judea", "Piaseczno": "Piaseczno",
    "Polonne": "Polonne", "Reggio": "Reggio Emilia", "Tudela": "Tudela", "Harbin": "Harbin", "Prague": "prague",
    "Talmudic Israel": "Galilee", "Talmudic Israel/Babylon": "Babylonia", "Corbeil-Cerf": "Corbeil",
}

# Where Talmudic sages taught (Sefaria slugs). Sages not listed get a labelled region point.
SAGE_PLACES = {
    "jerusalem": "hillel shammai shemaiah avtalyon shimon-b-shetach yehudah-b-tabbai rabban-gamliel-hazaken-(i) rabban-shimon-b-gamliel rabbi-hanina-segan-hakohanim akavyah-b-mahalalel bava-b-buta rabbi-yonatan-b-uziel yochanan-ben-bag-bag ben-he-he nahum-hamedi rabbi-tzadok-(i)",
    "yavneh": "rabban-yochanan-b-zakkai rabban-gamliel rabbi-elazar-b-azaryah shmuel-the-little shimon-hapaqoli rabbi-levitas-of-yavneh rabbi-yohanan-b-nuri rabbi-elazar-hisma shimon-b-zoma",
    "lod": "rabbi-eliezer-b-hyrcanus rabbi-tarfon rabbi-yehoshua-b-levi bar-kappara rabbi-simlai rabbi-ilai-(i)",
    "bnei-brak": "rabbi-akiva",
    "Peki'in": "rabbi-yehoshua-b-hananyah", "Emmaus": "rabbi-elazar-b-arakh", "Gimzo": "nahum-of-gamzo",
    "Kfar Aziz": "rabbi-yishmael-b-elisha", "Arraba": "rabbi-chanina-b-dosa", "Sikhnin": "rabbi-hananyah-b-teradyon",
    "tiberias": "shimon-b-azzai rabbi-meir sumkhos rabbi-yochanan-b-napacha rabbi-shimon-b-lakish rabbi-elazar-b-pedat rabbi-chiyya-b-abba rabbi-yirmeyah rabbi-yonah rav-zera rabbi-haggai rabbi-helbo rabbi-yehudah-nesia-(ii) hillel-hanasi rabbi-chiyya hizkiyah-b-hiyya yehudah-b-hiyya rabbi-yaakov-b-idi rabbi-abba rabbi-levi rabbi-shmuel-b-nahmani rabbi-shimon-b-abba rabbi-hama-b-r-hanina",
    "usha": "rabbi-yehudah-b-ilai rabban-shimon-b-gamliel-(ii) rabbi-natan-habavli rabbi-nehemiyah rabbi-yehudah-b-bava",
    "tzippori": "rabbi-yose-b-chalafta abba-halafta rabbi-yishmael-b-yose rabi rabbi-chanina-b-chama rabbi-yannai rabbi-yehudah-nesia-(i) rabban-gamliel-b-rabbi-(iii) rabbi-shimon-b-rabbi levi-b-sisi rabbi-bannaah rabbi-aphes",
    "Galilee": "shimon-bar-yochai rabbi-elazar-b-shimon rabbi-yose-hagelili rabbi-pinchas-b-yair rabbi-eliezer-b-r-yose-hagelili rabbi-elazar-b-shamua rabbi-tanhuma-b-abba elisha-ben-abuya",
    "caesarea": "rabbi-abahu rabbi-oshaya rabbi-hizkiyah rabbi-yitzhak-nappaha rabbi-hanina-b-pappa avimi-b-abbahu",
    "Nisibis": "rabbi-yehudah-b-betera-(i) rabbi-yehudah-b-betera-(ii)", "rome": "rabbi-mattia-b-heresh",
    "nehardea": "shmuel-(amora) avuha-di-shmuel karna mar-ukva amemar rav-dimi-of-nehardea rav-sheshet zeiri",
    "sura": "rav rav-huna rav-chisda rav-ashi ravina-(i) mar-b-rav-ashi rabbah-b-rav-huna rav-hamnuna-(i) rav-hamnuna-(ii) rav-chiya-b-ashi rav-yirmeyah-b-abba rav-giddel rav-kahana-(ii) mar-zutra rav-matenah",
    "pumbedita": "rav-yehudah-b-yechezkel rabbah-b-nachmani rav-yosef-b-chiyya abaye rav-nahman-b-yitzhak rav-zevid rav-kahana-(iv) rahava rav-hama rav-adda-b-ahavah-(i) rafram-(i) rav-aha-b-yaakov rav-kahana-(iii)",
    "mahoza": "rava rav-nachman-b-yaakov rabbah-b-avuha rav-safra", "Naresh": "rav-pappa rav-huna-b-r-yehoshua rav-pappi",
}
SAGE_PLACE = {s: p for p, ss in SAGE_PLACES.items() for s in ss.split()}
BABYLONIAN = set("ulla rabbah-bar-bar-chanah avimi geniva rabbah-b-hanah rami-b-hama".split())

T1 = {}
_T1 = """
hillel|hillel|Hillel the Elder|הלל הזקן|-60|10|jerusalem
shammai|shammai|Shammai|שמאי|-50|30|jerusalem
rabban-yochanan-b-zakkai|yochanan-ben-zakkai|Rabban Yochanan ben Zakkai|רבן יוחנן בן זכאי|1|80|yavneh
rabbi-eliezer-b-hyrcanus|eliezer-ben-hyrcanus|Rabbi Eliezer ben Hyrcanus|רבי אליעזר בן הורקנוס|45|117|lod
rabbi-yehoshua-b-hananyah|yehoshua-ben-chananiah|Rabbi Yehoshua ben Chananiah|רבי יהושע בן חנניה|40|131|Peki'in
rabbi-akiva|rabbi-akiva|Rabbi Akiva|רבי עקיבא|50|135|bnei-brak
rabbi-meir|rabbi-meir|Rabbi Meir|רבי מאיר|110|170|tiberias
shimon-bar-yochai|shimon-bar-yochai|Rabbi Shimon bar Yochai (Rashbi)|רבי שמעון בר יוחאי|100|160|Galilee
rabi|yehuda-hanasi|Rabbi Yehuda HaNasi (Rebbi)|רבי יהודה הנשיא|135|217|tzippori
rav|rav|Rav (Abba Aricha)|רב|175|247|sura
shmuel-(amora)|shmuel-of-nehardea|Shmuel of Nehardea|שמואל|165|254|nehardea
rabbi-yochanan-b-napacha|rabbi-yochanan|Rabbi Yochanan bar Nappacha|רבי יוחנן בר נפחא|180|279|tiberias
abaye|abaye|Abaye|אביי|280|339|pumbedita
rava|rava|Rava|רבא|280|352|mahoza
rav-ashi|rav-ashi|Rav Ashi|רב אשי|352|427|sura
sherira-gaon|sherira-gaon|Rav Sherira Gaon|רב שרירא גאון|906|1006|pumbedita
w:Hai ben Sherira|hai-gaon|Rav Hai Gaon|רב האי גאון|939|1038|pumbedita
saadia-gaon|saadia-gaon|Saadia Gaon|סעדיה גאון|882|942|sura
gershom-ben-yehudah|rabbeinu-gershom|Rabbeinu Gershom Me'or HaGolah|רבנו גרשום מאור הגולה|960|1040|mainz
rif|rif|Rif (Rabbi Isaac Alfasi)|רי״ף|1013|1103|lucena
rashi|rashi|Rashi|רש״י|1040|1105|troyes
rashbam|rashbam|Rashbam|רשב״ם|1085|1158|ramerupt
w:Rabbeinu Tam|rabbeinu-tam|Rabbeinu Tam|רבנו תם|1100|1171|ramerupt
yehuda-halevi|yehuda-halevi|Rabbi Yehuda HaLevi|רבי יהודה הלוי|1075|1141|toledo
ibn-ezra|ibn-ezra|Ibn Ezra|אבן עזרא|1089|1164|Tudela
raavad|raavad|Raavad of Posquières|ראב״ד|1125|1198|posquieres
rambam|rambam|Rambam (Maimonides)|רמב״ם|1138|1204|fustat
ramban|ramban|Ramban (Nachmanides)|רמב״ן|1194|1270|girona
rabbeinu-yonah-gerondi|rabbeinu-yonah|Rabbeinu Yonah of Gerona|רבנו יונה גירונדי|1200|1264|girona
maharam-of-rothenburg|maharam-of-rothenburg|Maharam of Rothenburg|מהר״ם מרוטנבורג|1215|1293|rothenburg
rashba1|rashba|Rashba|רשב״א|1235|1310|barcelona
rosh|rosh|Rosh (Rabbeinu Asher)|רא״ש|1250|1327|toledo
jacob-ben-asher|baal-haturim|Baal HaTurim (Rabbi Yaakov ben Asher)|בעל הטורים|1269|1343|toledo
nissim-of-gerona-(ran)|ran|Ran (Rabbeinu Nissim)|ר״ן|1320|1376|barcelona
isaac-abarbanel|abarbanel|Don Isaac Abarbanel|דון יצחק אברבנאל|1437|1508|lisbon
joseph-karo|yosef-karo|Rabbi Yosef Karo|רבי יוסף קארו|1488|1575|safed
moses-cordovero|ramak|Ramak (Rabbi Moshe Cordovero)|רמ״ק|1522|1570|safed
moses-isserles-(rema)|rema|Rema (Rabbi Moshe Isserles)|רמ״א|1530|1572|krakow
isaac-luria|arizal|Arizal (Rabbi Isaac Luria)|האר״י|1534|1572|safed
maharal|maharal|Maharal of Prague|מהר״ל מפראג|1520|1609|prague
moses-chaim-luzzatto-(ramchal)|ramchal|Ramchal (Rabbi Moshe Chaim Luzzatto)|רמח״ל|1707|1746|padua
baal-shem-tov|baal-shem-tov|Baal Shem Tov|הבעל שם טוב|1698|1760|medzhybizh
dov-baer-of-mezeritch-(maggid-of-mezeritch)|maggid-of-mezeritch|The Maggid of Mezeritch|המגיד ממזריטש|1704|1772|mezeritch
vilna-gaon|vilna-gaon|Vilna Gaon (Gra)|הגאון מווילנא|1720|1797|vilna
shneur-zalman-of-liadi|shneur-zalman-of-liadi|Rabbi Shneur Zalman of Liadi|רבי שניאור זלמן מליאדי|1745|1812|Lyady
chaim-of-volozhin|chaim-of-volozhin|Rabbi Chaim of Volozhin|רבי חיים מוולוז'ין|1749|1821|volozhin
akiva-eiger|akiva-eiger|Rabbi Akiva Eiger|רבי עקיבא איגר|1761|1837|poznan
moses-sofer|chatam-sofer|Chatam Sofer|חת״ם סופר|1762|1839|pressburg
nachman-of-breslov|nachman-of-breslov|Rabbi Nachman of Breslov|רבי נחמן מברסלב|1772|1810|breslov
israel-salanter|yisrael-salanter|Rabbi Yisrael Salanter|רבי ישראל סלנטר|1809|1883|vilna
yosef-hayyim|ben-ish-chai|Ben Ish Chai (Rabbi Yosef Chaim)|בן איש חי|1835|1909|baghdad
israel-meir-kagan|chofetz-chaim|Chofetz Chaim|החפץ חיים|1838|1933|radin
w:Chaim Soloveitchik|chaim-soloveitchik|Rabbi Chaim Soloveitchik of Brisk|רבי חיים סולובייצ'יק מבריסק|1853|1918|brisk
abraham-isaac-hacohen-kook|rav-kook|Rav Kook|הרב קוק|1865|1935|jerusalem
w:Avrohom Yeshaya Karelitz|chazon-ish|Chazon Ish|החזון איש|1878|1953|bnei-brak
moshe-feinstein|moshe-feinstein|Rav Moshe Feinstein|הרב משה פיינשטיין|1895|1986|new-york
menachem-mendel-schneersohn-(last-lubavitcher-rebbe)|lubavitcher-rebbe|The Lubavitcher Rebbe|הרבי מליובאוויטש|1902|1994|new-york
joseph-b-soloveitchik|rav-soloveitchik|Rav Soloveitchik (Rabbi Joseph B. Soloveitchik)|הרב יוסף דב סולובייצ'יק|1903|1993|boston
ovadiah-yosef|ovadia-yosef|Rabbi Ovadia Yosef|הרב עובדיה יוסף|1920|2013|jerusalem
""".strip()
for _l in _T1.splitlines():
    _k, _i, _e, _h, _b, _d, _p = _l.split("|")
    T1[_k] = dict(id=_i, en=_e, he=_h, born=int(_b), died=int(_d), place=_p)

CANONICAL = ["rabbi-akiva", "rav-ashi", "saadia-gaon", "rashi", "rambam", "ramban", "yosef-karo", "arizal",
             "vilna-gaon", "baal-shem-tov", "chofetz-chaim", "rav-soloveitchik", "moshe-feinstein"]

BIOS = {
    "rabbi-akiva": ("Foremost sage of the third generation of Tannaim, who by tradition began to study only at forty. He organized the oral law by subject and derived laws from the smallest details of the Torah's wording. He supported Bar Kokhba and was martyred by the Romans.", ["Mishnah (foundational traditions)", "Sifra (school of Rabbi Akiva)"]),
    "rav-ashi": ("Head of the academy of Sura at Mata Mechasya for more than half a century. With Ravina he is traditionally credited with the main redaction of the Babylonian Talmud.", ["Babylonian Talmud (redaction)"]),
    "saadia-gaon": ("Egyptian-born Gaon of Sura and a pioneer of Jewish philosophy, Hebrew grammar and biblical translation. He defended rabbinic tradition against the Karaites and translated the Torah into Judeo-Arabic.", ["Emunot veDeot", "Tafsir (Arabic Translation of the Torah)", "Siddur Rav Saadia Gaon", "Sefer HaEgron", "Commentary on Sefer Yetzirah"]),
    "rashi": ("Rabbi Shlomo Yitzchaki of Troyes, the most widely studied of all Jewish commentators. He studied in Mainz and Worms, and his lucid commentaries on the Bible and the Babylonian Talmud remain the starting point of Torah study.", ["Commentary on the Torah", "Commentary on Nevi'im and Ketuvim", "Commentary on the Babylonian Talmud", "Responsa of Rashi"]),
    "rambam": ("Rabbi Moshe ben Maimon, codifier, philosopher and physician. Born in Córdoba and driven out by the Almohads, he settled in Fustat, Egypt, where he led the community and wrote the first complete code of Jewish law.", ["Mishneh Torah", "Guide for the Perplexed", "Commentary on the Mishnah", "Sefer HaMitzvot", "Iggeret Teiman", "Treatise on Logic", "Responsa"]),
    "ramban": ("Rabbi Moshe ben Nachman of Girona, Talmudist, Kabbalist, physician and Bible commentator. He defended Judaism at the Disputation of Barcelona in 1263 and spent his last years in the Land of Israel, renewing the community of Jerusalem.", ["Commentary on the Torah", "Chiddushei HaRamban on the Talmud", "Milchamot Hashem", "Torat HaAdam", "Sha'ar HaGemul", "Iggeret HaRamban", "Hasagot on Sefer HaMitzvot"]),
    "yosef-karo": ("Author of the Shulchan Aruch, the most widely accepted code of Jewish law. Born in the Iberian peninsula and exiled as a child, he lived in the Ottoman Balkans before settling in Safed, where he headed a leading rabbinical court.", ["Shulchan Aruch", "Beit Yosef", "Kesef Mishneh", "Maggid Meisharim", "Avkat Rochel", "Bedek HaBayit"]),
    "arizal": ("Rabbi Isaac Luria, the most influential Kabbalist after the Zohar. Raised in Egypt, he taught in Safed for only about two years before his death at thirty-eight; his teachings survive mainly through his student Rabbi Chaim Vital.", ["Etz Chaim (recorded by Chaim Vital)", "Sha'ar HaKavanot (recorded by Chaim Vital)", "Sha'ar HaGilgulim (recorded by Chaim Vital)", "Pri Etz Chaim (recorded by Chaim Vital)", "Sabbath table hymns"]),
    "vilna-gaon": ("Rabbi Eliyahu ben Shlomo Zalman, the towering Talmudist of Lithuanian Jewry, who held no official post. His terse notes span the entire Torah literature, and his students shaped both the yeshiva movement and settlement in the Land of Israel.", ["Biur HaGra on Shulchan Aruch", "Aderet Eliyahu", "Hagahot HaGra on the Talmud", "Shenot Eliyahu", "Commentary on Proverbs", "Yahel Ohr on Zohar"]),
    "baal-shem-tov": ("Rabbi Yisrael ben Eliezer, founder of Chasidism, who taught joyful attachment to God open to every Jew. He settled in Medzhybizh around 1740; his teachings were passed on orally and recorded by his students.", ["Keter Shem Tov (collected teachings)", "Tzava'at HaRivash (collected teachings)", "Iggeret HaKodesh (letter on the ascent of the soul)"]),
    "chofetz-chaim": ("Rabbi Yisrael Meir Kagan of Radin, revered for his piety and known by the title of his work on the laws of proper speech. His Mishnah Berurah became the standard guide to daily practice for Ashkenazic Jewry.", ["Mishnah Berurah", "Biur Halacha", "Chafetz Chaim", "Shemirat HaLashon", "Ahavat Chesed", "Likutei Halachot", "Machaneh Yisrael"]),
    "rav-soloveitchik": ("Heir to the Brisker method and holder of a doctorate from Berlin, known simply as \"the Rav\". From Boston and Yeshiva University in New York he taught thousands of rabbis and became the leading philosophical voice of Modern Orthodoxy.", ["Halakhic Man", "The Lonely Man of Faith", "Kol Dodi Dofek", "The Halakhic Mind", "Shiurim LeZecher Abba Mari", "On Repentance"]),
    "moshe-feinstein": ("The most widely consulted halakhic authority of 20th-century America. He left the Soviet Union in 1937 and led Mesivtha Tifereth Jerusalem on New York's Lower East Side, answering questions on modern medicine, technology and daily life.", ["Igrot Moshe", "Dibrot Moshe", "Darash Moshe", "Kol Ram"]),
}

# Verified teacher -> students links. These override raw data when they conflict.
MESORAH = """
shemaiah > hillel, shammai
avtalyon > hillel, shammai
hillel > rabban-yochanan-b-zakkai
rabban-yochanan-b-zakkai > rabbi-eliezer-b-hyrcanus, rabbi-yehoshua-b-hananyah
rabbi-eliezer-b-hyrcanus > rabbi-akiva
rabbi-yehoshua-b-hananyah > rabbi-akiva
nahum-of-gamzo > rabbi-akiva
rabbi-tarfon > rabbi-akiva
rabbi-akiva > rabbi-meir, rabbi-yehudah-b-ilai, shimon-bar-yochai, rabbi-yose-b-chalafta, rabbi-elazar-b-shamua, rabbi-nehemiyah
rabi > rav, rabbi-chiyya, rabbi-chanina-b-chama
rabbi-chiyya > rav
rav > rav-huna, rav-yehudah-b-yechezkel
shmuel-(amora) > rav-yehudah-b-yechezkel
rav-yehudah-b-yechezkel > rabbah-b-nachmani, rav-yosef-b-chiyya
rabbah-b-nachmani > abaye
rav-yosef-b-chiyya > abaye, rava
rav-nachman-b-yaakov > rava
rava > rav-pappa
rav-pappa > rav-ashi
rav-kahana-(iv) > rav-ashi
rav-ashi > mar-b-rav-ashi, ravina-(i)
saadia-gaon > w:Dunash ben Labrat
sherira-gaon > w:Hai ben Sherira
gershom-ben-yehudah > w:Yaakov ben Yakar
w:Yaakov ben Yakar > rashi
Q20751423 > rashi
Q12408247 > rashi
rashi > rashbam, simchah-of-vitry, shemaiah-of-sossoines, w:Judah ben Nathan
rashbam > w:Rabbeinu Tam
w:Rabbeinu Tam > isaac-ben-samuel-of-dampierre, yosef-bekhor-shor, eliezer-of-metz
isaac-ben-samuel-of-dampierre > samson-ben-abraham-of-sens, barukh-ben-isaac-of-worms, w:Judah ben Isaac Messer Leon
eliezer-of-metz > eleazar-of-worms
w:Yechiel of Paris > maharam-of-rothenburg
yitzchak-ben-moshe-of-vienna > maharam-of-rothenburg
yehuda-hechasid > yitzchak-ben-moshe-of-vienna, eleazar-of-worms
maharam-of-rothenburg > rosh, mordechai1, shimshon-ben-tzadok
rosh > jacob-ben-asher
rabeinu-chananel > nissim-gaon
nissim-gaon > rif
rif > joseph-ibn-migash, yehuda-halevi
joseph-ibn-migash > w:Maimon ben Joseph
w:Maimon ben Joseph > rambam
rambam > avraham-ben-ha-rambam
azriel-of-gerona > ramban
w:Judah ben Yakar > ramban
w:Samuel of Speyer > yehuda-hechasid
ramban > rashba1, aharon-halevi
rashba1 > ritva, bachya-ben-asher, shem-tov-ben-avraham-ibn-gaon
nissim-of-gerona-(ran) > isaac-ben-sheshet-perfet, hasdai-ben-avraham-crescas, yosef-ibn-habib
hasdai-ben-avraham-crescas > joseph-albo
w:Jacob Berab > joseph-karo, moshe-ben-yosef-di-trani
joseph-karo > moses-alshikh, moses-cordovero
shlomo-halevi-alkabetz > moses-cordovero
moses-cordovero > eliyahu-de-vidas, isaac-luria
david-ben-solomon-ibn-(abi)-zimra > isaac-luria, betzalel-ben-abraham-ashkenazi
betzalel-ben-abraham-ashkenazi > isaac-luria, solomon-adeni
isaac-luria > chaim-vital, w:Israel Sarug
moses-alshikh > chaim-vital
w:Jacob Pollak > w:Shalom Shachna
w:Shalom Shachna > moses-isserles-(rema)
moses-isserles-(rema) > joshua-falk, mordechai-jaffe
maharshal > joshua-falk
maharal > yom-tov-lipmann-heller
yoel-ben-shmuel-sirkes > david-halevi-segal
moshe-margalit > vilna-gaon
vilna-gaon > chaim-of-volozhin, yisrael-ben-shmuel-of-shklov, Q12409284
chaim-of-volozhin > w:Yitzhak of Volozhin
w:Yitzhak of Volozhin > naphtali-zevi-yehudah-berlin
naphtali-zevi-yehudah-berlin > abraham-isaac-hacohen-kook, w:Chaim Soloveitchik, barukh-halevi-epstein
joseph-dov-halevi-soloveitchik > w:Chaim Soloveitchik
w:Chaim Soloveitchik > w:Moshe Soloveichik, brisker-rav, isser-zalman-meltzer, w:Elchonon Wasserman, w:Boruch Ber Leibowitz, w:Shimon Shkop
w:Moshe Soloveichik > joseph-b-soloveitchik
joseph-b-soloveitchik > w:Aharon Lichtenstein, w:Hershel Schachter, w:Norman Lamm, w:Shlomo Riskin
israel-meir-kagan > w:Elchonon Wasserman, w:Yosef Shlomo Kahaneman
isser-zalman-meltzer > moshe-feinstein, w:Aharon Kotler
w:Pesach Pruskin > moshe-feinstein
moshe-feinstein > moshe-david-tendler, w:Dovid Feinstein, w:Nisson Alpert
baal-shem-tov > dov-baer-of-mezeritch-(maggid-of-mezeritch), jacob-joseph-of-polonne, moshe-chaim-ephraim-of-sudilkov, menachem-nachum-of-chernobyl, pinchas-shapiro
dov-baer-of-mezeritch-(maggid-of-mezeritch) > shneur-zalman-of-liadi, levi-yitzchak-of-berditchev, elimelech-of-lizhensk, israel-hopstein-of-kozhnitz, menachem-mendel-of-vitebsk
elimelech-of-lizhensk > jacob-isaac-horowitz, avraham-yehoshua-heshel, naftali-tzvi-horowitz
jacob-isaac-horowitz > w:Simcha Bunim of Peshischa
w:Simcha Bunim of Peshischa > w:Menachem Mendel of Kotzk
w:Menachem Mendel of Kotzk > yitzchak-meir-rotenberg-alter, mordechai-leiner, avraham-bornsztain
mordechai-leiner > tzadok-hakohen-of-lublin
shneur-zalman-of-liadi > dov-baer-schneuri, aaron-halevi-horowitz, menachem-mendel-schneersohn-(third-lubavitcher-rebbe)
nachman-of-breslov > nathan-sternhartz
w:Nathan Adler > moses-sofer
pinchas-horowitz > moses-sofer
moses-sofer > w:Avraham Shmuel Binyamin Sofer, w:Moshe Schick
israel-salanter > w:Simcha Zissel Ziv
w:Simcha Zissel Ziv > nosson-tzvi-finkel
nosson-tzvi-finkel > w:Aharon Kotler, w:Yaakov Kamenetsky, yaakov-yitzchok-ruderman, w:Yitzchak Hutner, w:Yechiel Yaakov Weinberg
abraham-isaac-hacohen-kook > w:Zvi Yehuda Kook
Q966359 > menachem-mendel-schneersohn-(last-lubavitcher-rebbe)
w:Ezra Attiya > ovadiah-yosef
"""

# teacher>student pairs in raw data that are wrong (reversed, or not a teacher-student relationship)
REJECT_EDGES = {
    ("dov-baer-of-mezeritch-(maggid-of-mezeritch)", "baal-shem-tov"), ("isaac-luria", "moses-cordovero"),
    ("rabbeinu-yonah-gerondi", "ramban"), ("rabbi-meir", "rabbi-yaakov-b-qorshai"),
    ("rava", "rav-ashi"), ("heschel-of-cracow", "david-halevi-segal"), ("vilna-gaon", "pinchas-horowitz"),
    ("jacob-joshua-falk", "moses-ben-isaac-judah-lima"),
}

# Topics typed as authors/people that are groups, institutions, critics or non-scholars
EXCLUDE = set("""tosafot maccabees kollel-eretz-chemda yoatzot-halakhah-of-nishmat makhon-orot-hayerushalmi bar-kokhba alexander
titus hadrian yannai agrippa kalva-savua marta-the-daughter-of-boethus turnus-rufus munbaz nakdimon judith ifera-hurmiz
king-shapur luleyanus-and-pappas kamtza joseph-the-priest shlomtsion martin-luther-king-jr yochanan-the-high-priest
samuel-rolles-driver francis-brown charles-augustus-briggs onkelos-group yose-b-yoezer yose-b-yochanan nittai-haarbeli
yehoshua-b-perachya ben-sira yalta tavi""".split())

# base, collective title, display title, Hebrew title, author key, author EN, author HE, year, place, Sefaria title for URL, relationship
# Used both to correct Sefaria's own composition metadata and to add works absent from its index.
FEATURED_COMMENTARIES = """
Torah|Onkelos|Targum Onkelos|תרגום אונקלוס||Onkelos|אונקלוס|110|Judea|Onkelos Genesis|targum
Torah|Rashi|Rashi on the Torah|רש״י על התורה|rashi|||1090|troyes|Rashi on Genesis|commentary
Torah|Ibn Ezra|Ibn Ezra on the Torah|אבן עזרא על התורה|ibn-ezra|||1155|rome|Ibn Ezra on Genesis|commentary
Torah|Ramban|Ramban on the Torah|רמב״ן על התורה|ramban|||1265|girona|Ramban on Genesis|commentary
Torah|Rashbam|Rashbam on the Torah|רשב״ם על התורה|rashbam|||1140|ramerupt|Rashbam on Genesis|commentary
Torah|Ba'al HaTurim|Baal HaTurim|בעל הטורים|jacob-ben-asher|||1320|toledo||commentary
Torah|Sforno|Sforno on the Torah|ספורנו על התורה|ovadiah-seforno|||1540|Bologna|Sforno on Genesis|commentary
Torah|Kli Yakar|Kli Yakar|כלי יקר|shlomo-ephraim-ben-aaron-luntschitz|||1602|prague|Kli Yakar on Genesis|commentary
Torah|Or HaChaim|Or HaChaim|אור החיים|chaim-ibn-attar|||1742|venice|Or HaChaim on Genesis|commentary
Torah|Malbim|Malbim on the Torah|מלבי״ם על התורה|malbim|||1860|Bucharest|Malbim on Genesis|commentary
Torah|Haamek Davar|Ha'amek Davar (Netziv)|העמק דבר|naphtali-zevi-yehudah-berlin|||1879|volozhin|Haamek Davar on Genesis|commentary
Torah|Gur Aryeh|Gur Aryeh (Maharal)|גור אריה|maharal|||1578|prague|Gur Aryeh on Bereishit|super-commentary
Torah|Rav Hirsch|Rav Hirsch on the Torah|רש״ר הירש על התורה|samson-raphael-hirsch|||1870|frankfurt||commentary
Torah|Meshech Hochma|Meshech Chochmah|משך חכמה|meir-simha-hakohen-dvinsk|||1926|dvinsk|Meshech Hochma|commentary
Torah|Torah Temimah|Torah Temimah|תורה תמימה|barukh-halevi-epstein|||1902|Pinsk|Torah Temimah on Torah|commentary
Torah|Abarbanel|Abarbanel on the Torah|אברבנאל על התורה|isaac-abarbanel|||1505|venice|Abarbanel on Torah|commentary
Mishnah|Rambam|Rambam's Commentary on the Mishnah|פירוש המשנה לרמב״ם|rambam|||1168|fustat|Rambam on Mishnah Berakhot|commentary
Mishnah|Bartenura|Bartenura|ברטנורא|ovadiah-bartenura|||1500|jerusalem|Bartenura on Mishnah Berakhot|commentary
Mishnah|Tosafot Yom Tov|Tosafot Yom Tov|תוספות יום טוב|yom-tov-lipmann-heller|||1617|prague|Tosafot Yom Tov on Mishnah Berakhot|commentary
Mishnah|Yachin|Tiferet Yisrael (Yachin)|תפארת ישראל - יכין|israel-lifschitz|||1830|Gdańsk|Yachin on Mishnah Berakhot|commentary
Mishnah|Boaz|Tiferet Yisrael (Boaz)|תפארת ישראל - בועז|israel-lifschitz|||1830|Gdańsk|Boaz on Mishnah Berakhot|commentary
Mishnah|Rash MiShantz|Rash MiShantz|ר״ש משאנץ|samson-ben-abraham-of-sens|||1200|Sens|Rash MiShantz on Mishnah Kilayim|commentary
Mishnah|Melekhet Shelomoh|Melechet Shlomo|מלאכת שלמה|solomon-adeni|||1620|hebron|Melekhet Shelomoh on Mishnah Berakhot|commentary
Mishnah|Tosafot Rabbi Akiva Eiger|Tosafot Rabbi Akiva Eiger|תוספות רבי עקיבא איגר|akiva-eiger|||1830|poznan|Tosafot Rabbi Akiva Eiger on Mishnah Berakhot|commentary
Mishnah|German Commentary|German Commentary (Berlin Mishnayot)|פירוש גרמני למשנה||Samter, Baneth, Hoffmann and others|זמטר, בנט, הופמן ואחרים|1910|berlin||commentary
Mishnah|Mishnat Eretz Yisrael|Mishnat Eretz Yisrael|משנת ארץ ישראל||Shmuel, Ze'ev and Chana Safrai|שמואל, זאב וחנה ספראי|2008|jerusalem||commentary
Mishnah|Kehati|Kehati|קהתי|w:Pinchas Kehati|||1960|jerusalem||commentary
Talmud Bavli|Rif|Hilchot HaRif|הלכות הרי״ף|rif|||1090|lucena|Rif Berakhot|code
Talmud Bavli|Rashi|Rashi on the Talmud|רש״י על התלמוד|rashi|||1095|troyes|Rashi on Berakhot|commentary
Talmud Bavli|Tosafot|Tosafot|תוספות||The Tosafists|בעלי התוספות|1200|ramerupt|Tosafot on Berakhot|commentary
Talmud Bavli|Chiddushei Ramban|Chiddushei HaRamban|חידושי הרמב״ן|ramban|||1245|girona||novellae
Talmud Bavli|Rashba|Chiddushei HaRashba|חידושי הרשב״א|rashba1|||1290|barcelona|Rashba on Berakhot|novellae
Talmud Bavli|Ritva|Chiddushei HaRitva|חידושי הריטב״א|ritva|||1310|Seville||novellae
Talmud Bavli|Rosh|Piskei HaRosh|פסקי הרא״ש|rosh|||1310|toledo|Rosh on Berakhot|code
Talmud Bavli|Ran|Ran on the Rif|ר״ן על הרי״ף|nissim-of-gerona-(ran)|||1350|barcelona||super-commentary
Talmud Bavli|Meiri|Beit HaBechirah (Meiri)|בית הבחירה למאירי|menachem-meiri|||1300|perpignan|Meiri on Berakhot|commentary
Talmud Bavli|Rabbeinu Chananel|Rabbeinu Chananel|רבנו חננאל|rabeinu-chananel|||1035|kairouan|Rabbeinu Chananel on Berakhot|commentary
Talmud Bavli|Chidushei Halachot|Maharsha, Chidushei Halachot|מהרש״א, חידושי הלכות|maharsha|||1612|Ostroh|Chidushei Halachot on Berakhot|super-commentary
Talmud Bavli|Chidushei Agadot|Maharsha, Chidushei Aggadot|מהרש״א, חידושי אגדות|maharsha|||1627|Ostroh|Chidushei Agadot on Berakhot|commentary
Talmud Bavli|Maharam|Maharam of Lublin|מהר״ם מלובלין|maharam-lublin|||1610|lublin||super-commentary
Talmud Bavli|Penei Yehoshua|Pnei Yehoshua|פני יהושע|jacob-joshua-falk|||1739|frankfurt|Penei Yehoshua on Berakhot|novellae
Talmud Bavli|Chokhmat Shlomo|Chochmat Shlomo (Maharshal)|חכמת שלמה|maharshal|||1565|lublin||super-commentary
Talmud Bavli|Shita Mekubetzet|Shita Mekubetzet|שיטה מקובצת|betzalel-ben-abraham-ashkenazi|||1570|fustat||anthology
Talmud Bavli|Gilyon HaShas|Gilyon HaShas|גליון הש״ס|akiva-eiger|||1830|poznan||novellae
Mishneh Torah|Hasagot HaRa'avad|Hasagot HaRaavad|השגות הראב״ד|raavad|||1195|posquieres|Hasagot HaRa'avad on Mishneh Torah, Foundations of the Torah|critique
Mishneh Torah|Migdal Oz|Migdal Oz|מגדל עוז|shem-tov-ben-avraham-ibn-gaon|||1320|safed||commentary
Mishneh Torah|Maggid Mishneh|Maggid Mishneh|מגיד משנה|vidal-of-tolosa|||1350|Catalonia||commentary
Mishneh Torah|Hagahot Maimoniyot|Hagahot Maimoniyot|הגהות מיימוניות||Rabbi Meir HaKohen of Rothenburg|רבי מאיר הכהן מרוטנבורג|1295|rothenburg||glosses
Mishneh Torah|Kessef Mishneh|Kesef Mishneh|כסף משנה|joseph-karo|||1574|safed|Kessef Mishneh on Mishneh Torah, Foundations of the Torah|commentary
Mishneh Torah|Lechem Mishneh|Lechem Mishneh|לחם משנה|abraham-de-boton|||1585|salonika||commentary
Mishneh Torah|Mishneh LaMelech|Mishneh LaMelech|משנה למלך|judah-rosanes|||1720|istanbul||commentary
Mishneh Torah|Sha'ar HaMelekh|Sha'ar HaMelech|שער המלך|isaac-nunis-bilmonte|||1770|izmir||commentary
Mishneh Torah|Ohr Sameach|Or Sameach|אור שמח|meir-simha-hakohen-dvinsk|||1902|dvinsk||commentary
Mishneh Torah|Chiddushei Rabbeinu Chaim|Chiddushei Rabbeinu Chaim HaLevi|חידושי רבנו חיים הלוי|w:Chaim Soloveitchik|||1918|brisk||novellae
Mishneh Torah|Even Ha'azel|Even HaEzel|אבן האזל|isser-zalman-meltzer|||1935|jerusalem||commentary
Mishneh Torah|Tzafnat Pa'neach|Tzafnat Paneach|צפנת פענח|joseph-rosen|||1903|dvinsk||novellae
Mishneh Torah|Kiryat Sefer|Kiryat Sefer|קרית ספר|moshe-ben-yosef-di-trani|||1551|safed||commentary
Shulchan Aruch|Rema|Rema (HaMapah)|רמ״א - המפה|moses-isserles-(rema)|||1571|krakow||glosses
Shulchan Aruch|Me'irat Einayim|Sma (Sefer Me'irat Einayim)|סמ״ע - ספר מאירת עיניים|joshua-falk|||1606|lviv||commentary
Shulchan Aruch|Turei Zahav|Taz (Turei Zahav)|ט״ז - טורי זהב|david-halevi-segal|||1646|Ostroh||commentary
Shulchan Aruch|Siftei Kohen|Shach (Siftei Kohen)|ש״ך - שפתי כהן|shabbatai-ben-meir-hakohen|||1646|vilna||commentary
Shulchan Aruch|Magen Avraham|Magen Avraham|מגן אברהם|abraham-abele-gombiner|||1671|Kalisz||commentary
Shulchan Aruch|Be'er HaGolah|Be'er HaGolah|באר הגולה|moses-rivkes|||1662|amsterdam||source notes
Shulchan Aruch|Beur HaGra|Biur HaGra|ביאור הגר״א|vilna-gaon|||1780|vilna||commentary
Shulchan Aruch|Ketzot HaChoshen|Ketzot HaChoshen|קצות החושן|aryeh-leib-heller|||1788|Rozhniativ|Ketzot HaChoshen on Shulchan Arukh, Choshen Mishpat|novellae
Shulchan Aruch|Netivot HaMishpat, Beurim|Netivot HaMishpat|נתיבות המשפט|yaakov-lorberbaum|||1809|Leszno||commentary
Shulchan Aruch|Mishnah Berurah|Mishnah Berurah|משנה ברורה|israel-meir-kagan|||1884|radin|Mishnah Berurah|commentary
Shulchan Aruch|Biur Halacha|Biur Halacha|ביאור הלכה|israel-meir-kagan|||1884|radin||commentary
Shulchan Aruch|Arukh HaShulchan|Aruch HaShulchan|ערוך השולחן|yechiel-michel-epstein|||1895|novardok|Arukh HaShulchan|code
Shulchan Aruch|Kaf HaChayim|Kaf HaChayim|כף החיים|yaakov-chaim-sofer|||1910|jerusalem|Kaf HaChayim on Shulchan Arukh, Orach Chayim|commentary
Shulchan Aruch|Pri Megadim|Pri Megadim|פרי מגדים|joseph-ben-meir-teomim|||1782|Frankfurt (Oder)||super-commentary
Shulchan Aruch|Beit Shmuel|Beit Shmuel|בית שמואל|samuel-ben-uri-shraga-phoebus|||1689|Szydłowiec||commentary
Shulchan Aruch|Chelkat Mechokek|Chelkat Mechokek|חלקת מחוקק|moses-ben-isaac-judah-lima|||1658|vilna||commentary
Shulchan Aruch|Pitchei Teshuva|Pitchei Teshuvah|פתחי תשובה|tzvi-hirsh-eisenstadt|||1836|Grodno||digest
Shulchan Aruch|Rabbi Akiva Eiger|Hagahot Rabbi Akiva Eiger|הגהות רבי עקיבא איגר|akiva-eiger|||1830|poznan||glosses
Shulchan Aruch|Shulchan Arukh HaRav|Shulchan Aruch HaRav|שולחן ערוך הרב|shneur-zalman-of-liadi|||1800|Lyady|Shulchan Arukh HaRav|code
Zohar|Ketem Paz|Ketem Paz|כתם פז|shimon-lavi|||1570|Tripoli|Ketem Paz on Zohar|commentary
Zohar|Pardes Rimmonim|Pardes Rimonim (Ramak)|פרדס רימונים|moses-cordovero|||1548|safed|Pardes Rimmonim|systematic exposition
Zohar|Ohr Yakar|Or Yakar (Ramak)|אור יקר|moses-cordovero|||1565|safed||commentary
Zohar|Etz Chaim|Etz Chaim (Arizal)|עץ חיים|isaac-luria|||1573|safed|Sefer Etz Chaim|systematic exposition
Zohar|Sha'ar Ma'amarei Rashbi|Sha'ar Ma'amarei Rashbi (Arizal)|שער מאמרי רשב״י|chaim-vital|||1590|safed|Sha'ar Ma'amarei Rashbi|commentary
Zohar|Ohr HaChamah|Or HaChamah|אור החמה|abraham-azulai|||1619|hebron|Ohr HaChammah on Zohar|commentary
Zohar|Mikdash Melekh|Mikdash Melech|מקדש מלך|shalom-buzaglo|||1750|amsterdam|Mikdash Melekh on Zohar|commentary
Zohar|Mikdash Melekh, RaMaZ Commentary|Ramaz (Rabbi Moshe Zacuto)|פירוש הרמ״ז|w:Moses ben Mordecai Zacuto|||1680|mantua|Mikdash Melekh, RaMaZ Commentary on Zohar|commentary
Zohar|Yahel Ohr|Yahel Ohr (Vilna Gaon)|יהל אור|vilna-gaon|||1780|vilna|Yahel Ohr on Zohar|commentary
Zohar|Matok MiDvash|Matok MiDvash|מתוק מדבש||Rabbi Daniel Frisch|רבי דניאל פריש|1986|jerusalem||commentary
Zohar|Sulam|HaSulam (Baal HaSulam)|פירוש הסולם|yehuda-ashlag|||1953|tel-aviv|Sulam on Zohar|commentary
""".strip()

FEATURED = {
    "Torah": dict(id="torah", he="תורה", cat="Tanakh", year=-1300, place="jerusalem", url="https://www.sefaria.org/texts/Tanakh/Torah"),
    "Mishnah": dict(id="mishnah", he="משנה", cat="Mishnah", year=200, place="tzippori", author="rabi", url="https://www.sefaria.org/texts/Mishnah"),
    "Talmud Bavli": dict(id="talmud-bavli", he="תלמוד בבלי", cat="Talmud", year=500, place="sura", author="rav-ashi", url="https://www.sefaria.org/texts/Talmud/Bavli"),
    "Mishneh Torah": dict(id="mishneh-torah", he="משנה תורה", cat="Halakhah", year=1180, place="fustat", author="rambam", url="https://www.sefaria.org/texts/Halakhah/Mishneh%20Torah"),
    "Shulchan Aruch": dict(id="shulchan-aruch", he="שולחן ערוך", cat="Halakhah", year=1563, place="safed", author="joseph-karo", url="https://www.sefaria.org/texts/Halakhah/Shulchan%20Arukh"),
    "Zohar": dict(id="zohar", he="ספר הזוהר", cat="Kabbalah", year=1290, place="Guadalajara", url="https://www.sefaria.org/Zohar"),
}

# Sefaria slug -> Wikidata QID where the wiki links on the topic page point at the wrong entity (None = no match)
QID_FIX = {"dov-baer-schneuri": "Q2662227", "yissachar-eilenburg": "Q18714121", "sholom-mordechai-schwadron-(maharsham)": "Q7500250",
           "yisrael-yaakov-ben-shmuel-chagiz": "Q1678956", "yisrael-friedman1": "Q1674604", "beruriah": "Q469428", "aquilas": "Q335117",
           "shmuel-(amora)": "Q723557", "sumkhos": "Q2071105", "hananyah": "Q1061616",
           # look-alikes the automatic matcher must not link
           "yosef-farber": None, "yaakov-ben-chananel-sikili": None, "avimi-b-abbahu": None,
           "moshe-feinstein": "Q1391598", "menachem-mendel-schneersohn-(last-lubavitcher-rebbe)": "Q381397",
           "aharon-halevi": "Q2820057", "yitzchak-aizik-safrin-of-komarna": "Q6882579", "eliezer-yehudah-of-pintshov": None,
           "tzvi-hirsch-kaidanover": None, "yehuda-hechasid": "Q1391474", "raavad": "Q330769", "meir-ben-yitzhak": "Q12408770"}
# Same person under two Sefaria slugs: drop -> keep
SLUG_MERGE = {"yitzchak-karo": "isaac-ben-joseph-caro"}
# Generations for sages Sefaria leaves undated
GEN_FIX = {"beruriah": "T5", "onkelos": "T3", "rav-safra": "A4", "rabbi-yose-b-chanina": "A2", "rabbi-yudan": "A4",
           "rabbi-pinchas": "A5", "rabbi-sheila": "A1", "rav-rechumi": "A4", "rav-shmuel-b-yehudah": "A2",
           "rabbi-yohanan-b-gudgada": "T2", "abba-shaul-b-botnit": "T1", "yehoshua-b-gamla": "T1"}

# Dates / places for well-documented people whom the raw data leaves undated or unplaced
PERSON_FIX = {
    "eliezer-of-metz": dict(born=1115, died=1198, place="Metz"),
    "Q20751423": dict(fl=1060, place="mainz"), "Q12408247": dict(fl=1060, place="worms"),
    "w:Samuel of Speyer": dict(fl=1150, place="speyer"), "w:Judah ben Yakar": dict(fl=1200, place="barcelona"),
    "yehudah-ben-shimon-ashkenazi": dict(fl=1740, place="Tykocin"), "yitzchak-bar-yehudah-halevi": dict(fl=1270, place="Sens"),
    "yehudah-ben-eliezer": dict(fl=1313, place="troyes"), "rabbenu-ephraim": dict(fl=1095, place="Kalat Hammad"),
    "yissachar-eilenburg": dict(born=1550, died=1623, place="Gorizia"), "jacob-landau": dict(fl=1487, place="Naples"),
    "isaac-ben-joseph-of-corbeil": dict(died=1280, place="Corbeil"), "jacob-of-marvege": dict(fl=1203, place="Marvejols"),
    "johanan-treves": dict(born=1490, died=1557, place="Bologna"), "tzvi-hirsch-kaidanover": dict(died=1712, place="frankfurt"),
    "meshullam-feivush-heller": dict(born=1742, died=1794, place="Zbarazh"), "yechezkel-panet": dict(born=1783, died=1845, place="Alba Iulia"),
    "zev-wolf-of-zhitomyr4": dict(died=1798, place="Zhytomyr"), "yitzchak-eizik-epstein": dict(born=1770, died=1857, place="Homel"),
    "yisrael-yaakov-ben-shmuel-chagiz": dict(born=1620, died=1674, place="jerusalem"),
    "yisachar-shlomo-teichtal": dict(born=1885, died=1945, place="budapest"),
    "joseph-ben-emanuel-ergas1": dict(born=1685, died=1730, place="livorno"), "yitzchak-adarbi": dict(fl=1560, place="salonika"),
    "jacob-nachum-epstein": dict(born=1878, died=1952, place="jerusalem"), "rabbi-moshe-hadarshan": dict(fl=1040, place="narbonne"),
    "zerahiah-ben-shealtiel-hen-(gracian)": dict(fl=1290, place="rome"), "mordechai-cohen2": dict(fl=1600, place="safed"),
    "isaac-ben-samuel-of-dampierre": dict(born=1115, died=1184, place="Dampierre"),
    "shimshon-ben-tzadok": dict(died=1312, place="rothenburg"),
    "w:Israel Sarug": dict(died=1610, place="venice"),
    "simchah-of-vitry": dict(died=1105, place="Vitry"),
    "yosef-ibn-habib": dict(fl=1400, place="barcelona"),
}

# Main place of activity, where the automatic choice (work > residence > death > birth) lands somewhere incidental
PLACE_FIX = {k: v for v, ks in {
    "lunel": "rabbenu-yehonatan-of-lunel", "Bucharest": "malbim", "mainz": "yaakov-levi-moelin", "nikolsburg": "menahem-nahum-trebitsch",
    "amsterdam": "elazar-rokeach-of-amsterdam", "Czernowitz": "chaim-tyrer-of-tchernovitz",
    "volozhin": "naphtali-zevi-yehudah-berlin", "prague": "shlomo-ephraim-ben-aaron-luntschitz",
    "frankfurt": "samson-raphael-hirsch jacob-joshua-falk w:Nathan_Adler", "altona": "yaakov-emden yaakov-ettlinger zvi-ashkenazi",
    "algiers": "isaac-ben-sheshet-perfet shimon-ben-tzemach-duran", "zaragoza": "hasdai-ben-avraham-crescas",
    "vilna": "shabbatai-ben-meir-hakohen", "london": "nathan-marcus-adler", "dvinsk": "joseph-rosen", "pumbedita": "achai-gaon",
    "novardok": "yosef-yozel-horowitz", "Baranovich": "w:Elchonon_Wasserman", "Skokie": "eliezer-berkovits",
    "jerusalem": "yeshayahu-leibowitz yehoshua-hartman isaiah-halevi-horovitz hezekiah-da-silva", "tel-aviv": "hayim-nahman-bialik",
    "lublin": "maharam-lublin", "kovno": "nosson-tzvi-finkel", "safed": "shem-tov-ben-avraham-ibn-gaon moshe-ben-yosef-di-trani samuel-de-ueda w:Jacob_Berab",
    "Korets": "pinchas-shapiro", "Coucy": "moses-ben-jacob-of-coucy", "padua": "maharam-of-padua", "Nuremberg": "mordechai1",
    "new-york": "moshe-david-tendler j-david-bleich judah-david-eisenstein", "Kotzk": "w:Menachem_Mendel_of_Kotzk",
    "salonika": "moses-almosnino", "Wiener Neustadt": "israel-isserlin", "Krotoschin": "menachem-mendel-auerbach",
    "Sudilkov": "moshe-chaim-ephraim-of-sudilkov", "Seville": "ritva",
}.items() for k in ks.replace("_", " ").replace(" w:", "|w:").replace("|", "\n").splitlines() for k in ([k] if k.startswith("w:") else k.split())}

# Wikidata lists these as rabbis; they are not part of the rabbinic scholarly tradition the atlas maps
EXCLUDE_QIDS = {
    "Q302": "Jesus", "Q299215": "Sabbatai Zevi", "Q708525": "Jacob Frank", "Q2080920": "Petrus Alphonsi", "Q4116087": "Ka'b al-Ahbar",
    "Q127609": "Bernard Etxepare", "Q3047056": "Izates",
}
EXTRA_ALIASES = {"rav-ashi": ["Ashi", "Rabbana Ashi", "רבנא אשי"]}

# Sefaria works with no usable place: title or collective title -> (place, year or None to keep Sefaria's)
WORK_FIX = {
    "Da'at Zekenim": ("Northern France", None), "Hadar Zekenim": ("Northern France", None), "Tosafot Yeshanim": ("Northern France", None),
    "Tosafot Chad Mikamei": ("Northern France", None), "Piskei Tosafot": ("Northern France", None), "Midrash Aggadah": ("Northern France", None),
    "Chemdat Yamim": ("sanaa", 1660), "Targum Jerusalem": ("Galilee", None), "Targum Sheni": ("Galilee", 600), "Aramaic Targum": ("Galilee", 600),
    "Mekhilta DeRabbi Yishmael": ("Galilee", None), "Sifrei Zuta": ("Galilee", 220), "Aggadat Bereshit": ("Galilee", 900),
    "Sefer HaChinukh": ("barcelona", None), "Kol Bo": ("Provence", 1330), "Sefer HaBahir": ("Provence", 1180), "Sefer Yetzirah": ("Galilee", 300),
    "Heikhalot Rabbati": ("Galilee", 600), "Leket Yosher": ("Wiener Neustadt", 1470), "Yalkut Shimoni on Torah": ("frankfurt", 1250),
    "Yalkut Shimoni on Nach": ("frankfurt", 1250), "Shulchan Arukh, Introduction": ("safed", 1563),
}
# Multi-author sets published as one work
MERGE_SETS = {"Ikar Tosafot Yom Tov", "Mishnat Eretz Yisrael", "German Commentary"}

# Duplicate Wikidata items for one person whose names are too different to match automatically: drop -> keep
WD_MERGE = {"Q4662602": "Q2820057", "Q133698269": "Q4802692", "Q113715238": "Q12632285", "Q124599020": "Q85980616", "Q33100507": "Q12408255",
            "Q131771136": "Q975577", "Q124386446": "Q6866685"}

# Hebrew names absent from every cached source, or stored there in an unusable form. Keyed by Sefaria slug or QID.
HE_NAMES = {
    "abraham-cohen": "אברהם כהן", "meir-posner": "מאיר פוזנר", "yitzchak-adarbi": "יצחק אדרבי", "Q124960362": "אהרן בן משולם",
    "Q21055352": "יוסף פארדו", "Q11774427": "דוד בן שלמה אלטרס", "Q120282916": "דוד טרענק", "Q4865867": "ברוך מאיירס", "Q100998566": "אריה ליב תאומים",
}
HE_NAME_FIX = {"העשיל מקראקא, אברהם יהושע העשל מקראקא": "אברהם יהושע העשיל מקראקא"}

# Hospitals and cemeteries recorded as a place of death -> the city they stand in (center id, Wikidata QID, or explicit place)
INSTITUTION_CITY = {
    "Q12040651": "bnei-brak",  # Mayanei Hayeshua
    "Q12404506": "jerusalem", "Q2331605": "jerusalem", "Q16129695": "jerusalem", "Q2087862": "jerusalem",  # Hadassah (all campuses), Shaare Zedek
    "Q12404509": "jerusalem", "Q12404547": "jerusalem",  # Rothschild Hospital, Mount of Olives cemetery
    "Q1476505": "new-york", "Q6735870": "new-york", "Q20205110": "new-york",  # Mount Sinai, Maimonides, Lebanon (Bronx)
    "Q7061378": "safed", "Q4897536": "boston",
    "Q2561450": "Q33935", "Q56515250": "Q33935",  # Sourasky, Assuta -> Tel Aviv
    "Q2915012": "Q192807", "Q108103540": "Q190828", "Q6958598": "Q190828",  # Sheba -> Ramat Gan; Beilinson, Segula -> Petah Tikva
    "Q2918008": "Q192225", "Q2918928": "Q152436", "Q4215457": "Q41621", "Q97210000": "Q41843",  # Netanya, Kfar Saba, Haifa, Beersheba
    "Q1143779": "Q84", "Q7374196": "Q84", "Q1472068": "Q5092", "Q123299991": "Q1345",  # London, Baltimore, Philadelphia
    "Q50573096": "Q462799", "Q6833796": "Q1297", "Q7367861": "Q16554", "Q7564711": "Q744948",  # Evanston, Chicago, Denver, New Rochelle
    "Q7987259": ("Valhalla", "ולהאלה", 41.0748, -73.7751),  # Westchester Medical Center
}
