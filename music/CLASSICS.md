# Классика: откуда записи

Микс «Классика» в проигрывателе обучения (src/audio/classics.js), 10 пьес. Каждая запись — с Wikimedia Commons, и музыка, и само
исполнение — общественное достояние (или CC0): слушать и раздавать можно без ограничений. Файлы перекодированы в mp3
128 кбит/с, громкость выровнена под остальные пьесы (ffmpeg loudnorm, −16 LUFS).

Шаблон в последнем столбце — права на саму запись со страницы Commons (`python3 scripts/fetch-classics.py --check`):
`PD-author` — исполнитель сам отдал запись в общественное достояние, `cc-zero` и `Cc-pd` — то же по форме Creative Commons.
Оцифровки старых пластинок (European Archive) не берём: у них свободна только музыка, а права на запись истекли не везде.

| Файл | Пьеса | Источник | Лицензия | Исполнитель |
|---|---|---|---|---|
| `cl-beethoven5.mp3` | Бетховен, Симфония № 5 — I. Allegro con brio | https://commons.wikimedia.org/wiki/File:Ludwig_van_Beethoven_-_symphony_no._5_in_c_minor,_op._67_-_i._allegro_con_brio.ogg | Public domain | Оркестр Скидморского колледжа (Skidmore College Orchestra) для Musopen; запись — {{PD-author}} |
| `cl-moonlight.mp3` | Бетховен, «Лунная соната» — I. Adagio sostenuto | https://commons.wikimedia.org/wiki/File:Ludwig_van_Beethoven_-_sonata_no._14_in_c_sharp_minor_'moonlight',_op._27_no._2_-_i._adagio_sostenuto.ogg | Public domain | Пол Питман (Paul Pitman) для Musopen; запись — {{PD-author}} |
| `cl-mozart40.mp3` | Моцарт, Симфония № 40 — I. Molto allegro | https://commons.wikimedia.org/wiki/File:Mozart_-_Symphony_No._40_in_G_minor,_K550_-_I._Molto_allegro_(Musopen_Symphony).flac | Public domain | Musopen Symphony (Чешский национальный симфонический оркестр, проект Musopen на Kickstarter); запись — {{PD-author}} |
| `cl-chopin-nocturne.mp3` | Шопен, Ноктюрн ми-бемоль мажор, op. 9 № 2 | https://commons.wikimedia.org/wiki/File:Nocturne_in_E_flat_major,_Op._9_no._2.mp3 | Public Domain | Фрэнк Леви (Frank Levy), Musopen; запись — {{Cc-pd}} |
| `cl-chopin-raindrop.mp3` | Шопен, Прелюдия «Капли дождя», op. 28 № 15 | https://commons.wikimedia.org/wiki/File:Prelude_Op._28_no._15.mp3 | CC0 | Musopen (собрание «musopen-chopin»); запись — {{cc-zero}} |
| `cl-grieg-morning.mp3` | Григ, «Утро» из «Пер Гюнта» | https://commons.wikimedia.org/wiki/File:Grieg_-_Peer_Gynt_Suite_No._1,_Op._46_-_I._Morning_Mood_(Musopen_Symphony).flac | Public domain | Musopen Symphony (Чешский национальный симфонический оркестр, Kickstarter); запись — {{PD-author}} |
| `cl-grieg-king.mp3` | Григ, «В пещере горного короля» | https://commons.wikimedia.org/wiki/File:Musopen_-_In_the_Hall_Of_The_Mountain_King.ogg | Public domain | Musopen Symphony (Чешский национальный симфонический оркестр, Kickstarter); запись — {{PD-author}} |
| `cl-dvorak-new-world.mp3` | Дворжак, Симфония «Из Нового Света» — IV. Allegro con fuoco | https://commons.wikimedia.org/wiki/File:Antonin_Dvorak_-_symphony_no._9_in_e_minor_'from_the_new_world',_op._95_-_iv._allegro_con_fuoco.ogg | Public domain | Musopen (исполнитель на странице не назван); запись — {{PD-author/Musopen}} |
| `cl-satie-gymnopedie.mp3` | Сати, Гимнопедия № 1 | https://commons.wikimedia.org/wiki/File:Erik_Satie_-_gymnopedies_-_la_1_ere._lent_et_douloureux.ogg | Public domain | Робин Альчиаторе (Robin Alciatore), Musopen; запись — {{PD-author}} |
| `cl-vivaldi-spring.mp3` | Вивальди, «Весна» из «Времён года» | https://commons.wikimedia.org/wiki/File:Free_Tim_-_Vivaldos_Spring_from_the_Four_Seasons-Allegro.ogg | CC0 | Free Tim (Free Music Archive); запись — {{cc0}} |
