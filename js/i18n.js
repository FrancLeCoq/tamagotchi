// ═══════════════════════════════════════════════════════════
// I18N — Bilingue EN (défaut) / FR
// Usage: I18n.t('key'), I18n.t('key',{n:5}), I18n.set('fr'|'en')
// HTML: <span data-i18n="key"></span>  → texte
//       data-i18n-html pour innerHTML
// ═══════════════════════════════════════════════════════════
var I18n = {
    lang: 'en',
    _listeners: [],

    DICT: {
        // ─── Splash ───
        splash_tagline:        {en:'RAISE FRANCIS · EVOLVE HIM',         fr:'ÉLÈVE FRANCIS · FAIS-LE ÉVOLUER'},
        splash_franc:          {en:'HOLDERS PLAY UNLIMITED',             fr:'LES HOLDERS JOUENT EN ILLIMITÉ'},
        btn_resume:            {en:'RESUME',                              fr:'REPRENDRE'},
        btn_new_game:          {en:'NEW GAME',                           fr:'NOUVELLE PARTIE'},
        connect_wallet:        {en:'Connect Wallet →',                   fr:'Connecter Wallet →'},
        franc_rules:           {en:'$FRANC RULES',                       fr:'RÈGLES $FRANC'},
        rule_without_a:        {en:'Without',                            fr:'Sans'},
        rule_without_b:        {en:'ENDS AFTER CHICK STAGE',             fr:'FIN APRÈS LE STADE POUSSIN'},
        rule_with_a:           {en:'With',                               fr:'Avec'},
        rule_with_b:           {en:'or',                                 fr:'ou'},
        rule_with_c:           {en:'UNLIMITED PLAY',                     fr:'JEU ILLIMITÉ'},
        record_label:          {en:'Longevity record',                  fr:'Record de longévité'},
        days_suffix:           {en:'days',                               fr:'jours'},
        lang_label:            {en:'Language',                           fr:'Langue'},
        lang_en:               {en:'English',                            fr:'Anglais'},
        lang_fr:               {en:'French',                             fr:'Français'},

        // ─── Stats panel ───
        stat_happiness:        {en:'Happiness',                          fr:'Bonheur'},
        stat_hunger:           {en:'Hunger',                             fr:'Faim'},
        stat_play:             {en:'Play',                               fr:'Jeu'},
        stat_energy:           {en:'Energy',                             fr:'Énergie'},
        stat_health:           {en:'Health',                            fr:'Santé'},
        stat_hygiene:          {en:'Hygiene',                            fr:'Hygiène'},
        stat_love:             {en:'Love',                               fr:'Amour'},
        level_n:               {en:'Level {n}',                          fr:'Niveau {n}'},

        // ─── Actions ───
        act_feed:              {en:'Feed',                               fr:'Nourrir'},
        act_play:              {en:'Play',                               fr:'Jouer'},
        act_sleep:             {en:'Sleep',                              fr:'Dormir'},
        act_wake:              {en:'Wake up',                            fr:'Réveiller'},
        act_cuddle:            {en:'Cuddle',                             fr:'Câliner'},
        act_heal:              {en:'Heal',                               fr:'Soigner'},

        // ─── Bottom nav ───
        nav_stats:             {en:'Stats',                              fr:'Stats'},
        nav_buildings:         {en:'Buildings',                          fr:'Bâtiments'},
        nav_sound:             {en:'Sound',                              fr:'Son'},
        nav_pause:             {en:'Pause',                              fr:'Pause'},
        nav_more:              {en:'More',                               fr:'Plus'},

        // ─── Overlays / headers ───
        hdr_care:              {en:'Care 💊',                            fr:'Soins 💊'},
        hdr_settings:          {en:'Settings',                           fr:'Paramètres'},
        hdr_feed:              {en:'Feed',                               fr:'Nourrir'},
        hdr_stats:             {en:'Statistics',                         fr:'Statistiques'},
        hdr_minigame:          {en:'Mini-game',                          fr:'Mini-jeu'},
        hdr_play:              {en:'Play 🎮',                            fr:'Jouer 🎮'},
        hdr_buildings:         {en:'Buildings 🏗️',                       fr:'Bâtiments 🏗️'},
        hdr_quests:            {en:'🎯 Daily quests',                    fr:'🎯 Quêtes du jour'},
        hdr_journal:           {en:'📔 Francis\u2019 journal',           fr:'📔 Journal de Francis'},

        hdr_album:             {en:'📖 Album of finds', fr:'📖 Album des trouvailles'},
        more_guide:            {en:'Guided tour', fr:'Visite guidée'},
        tab_house:             {en:'🏠 House', fr:'🏠 Maison'},
        tab_garden:            {en:'🌻 Garden', fr:'🌻 Jardin'},

        care_heal:             {en:'Cure',                               fr:'Guérir'},
        care_toilet:           {en:'Toilet',                             fr:'Toilette'},
        care_shower:           {en:'Shower',                             fr:'Douche'},
        care_brush:            {en:'Brushing',                           fr:'Brossage'},
        more_journal:          {en:'Journal',                            fr:'Journal'},
        more_notif:            {en:'Notifications',                      fr:'Notifications'},
        more_wallet:           {en:'Wallet',                             fr:'Wallet'},
        more_reset:            {en:'Reset',                              fr:'Reset'},

        play_minigame:         {en:'Mini-game',                          fr:'Mini-jeu'},
        play_read:             {en:'Reading',                            fr:'Lecture'},
        play_sudoku:           {en:'Sudoku',                             fr:'Sudoku'},
        play_morpion:          {en:'Tic-tac-toe',                        fr:'Morpion'},
        play_catch:            {en:'Catch',                              fr:'Attrape'},
        play_roost:            {en:'Roost Clicker',                      fr:'Roost Clicker'},

        // ─── Evolution / wallet gate / death ───
        evo_title:             {en:'✨ Evolution! ✨',                    fr:'✨ Évolution ! ✨'},
        evo_ok:                {en:'Cock-a-doodle-doo!',                 fr:'Cocorico !'},
        wg_title:              {en:'🔒 Chick mode over!',                fr:'🔒 Mode Poussin terminé !'},
        wg_text:               {en:'Connect your wallet to unlock the rest!', fr:'Connecte ton wallet pour débloquer la suite !'},
        wg_connect:            {en:'🔗 Connect Wallet',                  fr:'🔗 Connecter Wallet'},
        wg_skip:               {en:'Restart as a chick →',               fr:'Recommencer en poussin →'},
        death_title:           {en:'Francis is gone...',                 fr:'Francis est parti...'},
        death_restart:         {en:'New egg 🥚',                         fr:'Nouvel œuf 🥚'},
        death_lived:           {en:'{nom} lived {d} days. Cause: {cause}', fr:'{nom} a vécu {d}j. Cause: {cause}'},

        // ─── Pause / birth ───
        pause_text:            {en:'PAUSE',                              fr:'PAUSE'},
        pause_resume:          {en:'▶ Resume',                           fr:'▶ Reprendre'},
        birth_skip:            {en:'Skip ▶',                             fr:'Passer ▶'},

        // ─── Farm ───
        farm_happiness:        {en:'Pen happiness',                      fr:'Bonheur enclos'},
        farm_feed:             {en:'Feed',                               fr:'Nourrir'},
        farm_clean:            {en:'Clean',                              fr:'Nettoyer'},
        farm_buy:              {en:'🐔 Buy (50🪙)',                       fr:'🐔 Acheter (50🪙)'},

        // ─── Toasts / dynamic (app.js) ───
        t_resume:              {en:'▶ Resumed!',                         fr:'▶ Reprise !'},
        t_notif_unsupported:   {en:'🔔 Web notifications aren\'t available inside Telegram. Enable notifications for the Telegram app in your phone settings instead.', fr:'🔔 Les notifications web ne sont pas disponibles dans Telegram. Active plutôt les notifications de l\'app Telegram dans les réglages de ton téléphone.'},
        t_notif_already:       {en:'🔔 Notifications already enabled!',  fr:'🔔 Notifications déjà activées !'},
        t_notif_blocked:       {en:'🔕 Notifications blocked — allow them in your browser settings', fr:'🔕 Notifications bloquées — autorise-les dans les réglages du navigateur'},
        t_notif_on:            {en:'🔔 Notifications on! Francis will message you via @FrancisLeCoqBot', fr:'🔔 Notifications activées ! Francis t\'écrira via @FrancisLeCoqBot'},
        t_notif_off:           {en:'🔕 Notifications disabled',           fr:'🔕 Notifications désactivées'},
        t_notif_test:          {en:'Francis says hello! 🐓',             fr:'Francis te dit bonjour ! 🐓'},
        t_notif_refused:       {en:'🔕 Notifications declined',          fr:'🔕 Notifications refusées'},
        t_reset_confirm:       {en:'Reset?',                             fr:'Réinitialiser ?'},
        t_wallet_ok:           {en:'✅ Wallet connected!',               fr:'✅ Wallet connecté !'},
        t_born:                {en:'🥚 Francis is born!',                fr:'🥚 Francis est né !'},
        t_nothing_clean:       {en:'Nothing to clean!',                  fr:'Rien à nettoyer !'},

        // ─── Hints (renderer) ───
        hint_hunger:           {en:'🌾 Francis is hungry → Feed',        fr:'🌾 Francis a faim → Nourrir'},
        hint_energy:           {en:'😴 Francis is exhausted → Sleep',    fr:'😴 Francis est épuisé → Dormir'},
        hint_health:           {en:'❤️ Francis is sick → Heal',          fr:'❤️ Francis est malade → Soigner'},
        hint_hygiene:          {en:'🧼 Francis is dirty → Shower',       fr:'🧼 Francis est sale → Douche'},
        hint_love:             {en:'💕 Francis feels lonely → Cuddle',   fr:'💕 Francis se sent seul → Câliner'},
        hint_play:             {en:'🎮 Francis is bored → Play',         fr:'🎮 Francis s\u2019ennuie → Jouer'},

        // ─── Stages (engine) ───
        stage_chick:           {en:'Chick',                              fr:'Poussin'},
        stage_chick_f:         {en:'Chickette',                          fr:'Poussinette'},
        stage_little:          {en:'Little Rooster',                     fr:'Petit Coq'},
        stage_little_f:        {en:'Hennie',                             fr:'Cocotte'},
        stage_teen:            {en:'Teen Rooster',                       fr:'Coq Ado'},
        stage_teen_f:          {en:'Pullet',                             fr:'Poulette'},
        stage_adult:           {en:'Adult Rooster',                      fr:'Coq Adulte'},
        stage_adult_f:         {en:'Françoise',                          fr:'Françoise'},
        stage_old:             {en:'Old Rooster',                        fr:'Coq Vieux'},
        stage_old_f:           {en:'Granny Feather',                     fr:'Mamie Plume'},

        // ─── Food (engine) ───
        food_grain:            {en:'Grain',                              fr:'Grain'},
        food_mais:             {en:'Corn',                               fr:'Maïs'},
        food_baguette:         {en:'Baguette',                          fr:'Baguette'},
        food_graines:          {en:'Seeds',                              fr:'Graines'},
        food_gateau:           {en:'Cake',                               fr:'Gâteau'},
        food_fromage:          {en:'Cheese',                             fr:'Fromage'},

        // ─── Housing (engine) ───
        house_poulailler:      {en:'Henhouse',                           fr:'Poulailler'},
        house_bois:            {en:'Wooden house',                       fr:'Maison en bois'},
        house_brique:          {en:'Brick house',                        fr:'Maison en brique'},
        house_chateau:         {en:'Castle',                             fr:'Château'},
        house_palace:          {en:'Palace',                             fr:'Palace'},
        house_spacex:          {en:'SpaceX',                             fr:'SpaceX'},

        // ─── Events (features) ───
        ev_fox_title:          {en:'The foxes attack!',                  fr:'Les renards attaquent !'},
        ev_fox_text:           {en:'Foxes are invading the henhouse! What do you do?', fr:'Les renards envahissent le poulailler ! Que fais-tu ?'},
        ev_fox_c1:             {en:'Hide Francis + hunter intervention 🔫 (−{p}% pot tax 💰)', fr:'Cacher Francis + intervention d\u2019un chasseur 🔫 (taxe de −{p}% sur votre cagnotte 💰)'},
        ev_fox_c2:             {en:'Hide Francis without paying 🙈',     fr:'Cacher Francis sans payer 🙈'},
        ev_fox_r1:             {en:'The hunter secures the henhouse! (-{c} 🪙)', fr:'Le chasseur sécurise le poulailler ! (-{c} 🪙)'},
        ev_fox_r2:             {en:'Francis was devoured by the foxes... 💀', fr:'Francis a été dévoré par les renards... 💀'},
        ev_fox_death:          {en:'Devoured by the foxes',              fr:'Dévoré par les renards'},

        ev_storm_title:        {en:'Storm!',                             fr:'Tempête !'},
        ev_storm_text:         {en:'A storm is raging! What do you do?', fr:'Une tempête fait rage ! Que fais-tu ?'},
        ev_storm_c1:           {en:'Hide Francis 🏠',                    fr:'Cacher Francis 🏠'},
        ev_storm_c2:           {en:'Learn to fly 🪽',                    fr:'Apprendre à voler 🪽'},
        ev_storm_r1:           {en:'Francis takes shelter, the weather calms down...', fr:'Francis se met à l\u2019abri, le temps se calme...'},
        ev_storm_r2:           {en:'Francis flew away... and never came back 💀', fr:'Francis s\u2019est envolé... et n\u2019est jamais revenu 💀'},
        ev_storm_death:        {en:'Carried off by the storm',           fr:'Emporté par la tempête'},

        ev_sick_title:         {en:'PANDEMIC — Covid19!',                fr:'PANDÉMIE — Covid19 !'},
        ev_sick_text:          {en:'A pandemic hits the henhouse! Do you vaccinate Francis?', fr:'Une pandémie frappe le poulailler ! Vaccines-tu Francis ?'},
        ev_sick_c1:            {en:'Vaccinate 💉',                       fr:'Vacciner 💉'},
        ev_sick_c2:            {en:'No vaccine 🚫',                      fr:'Pas de vaccin 🚫'},
        ev_sick_r1:            {en:'Vaccinated! Health back to 100% 💪', fr:'Vacciné ! Santé à 100% 💪'},
        ev_sick_r2:            {en:'Disaster... Health dropped to 0%!',  fr:'Catastrophe... Santé tombée à 0% !'},

        ev_friend_title:       {en:'Chantal\u2019s visit',               fr:'Visite de Chantal'},
        ev_friend_text:        {en:'Chantal, his breeder, comes to visit him!', fr:'Chantal, son éleveuse, vient lui rendre visite !'},
        ev_friend_c1:          {en:'Give a hug 🤗',                      fr:'Faire un câlin 🤗'},
        ev_friend_c2:          {en:'Collect & sell the eggs 🥚',          fr:'Récupérer les œufs et les vendre 🥚'},
        ev_friend_r1:          {en:'+40% love 💕',                       fr:'+40% amour 💕'},
        ev_friend_r2:          {en:'🥚→🪙 +50 coins!',                    fr:'🥚→🪙 +50 pièces !'},

        ev_band_hunter:        {en:'🔫 The hunter secures the henhouse', fr:'🔫 Le chasseur sécurise le poulailler'},
        ev_band_shelter:       {en:'🏠 Francis is sheltered',           fr:'🏠 Francis est à l\u2019abri'},
        ev_band_love:          {en:'💕 +40% love',                      fr:'💕 +40% amour'},
        ev_band_eggs:          {en:'🥚→🪙 +50 coins!',                   fr:'🥚→🪙 +50 pièces !'},
        ev_band_vaccine:       {en:'💉 VACCINATION IN PROGRESS',        fr:'💉 VACCINATION EN COURS'},
        ev_friend_bubble:      {en:'Hi my friend! Just popping by for a little surprise visit 💕', fr:'Coucou mon ami ! Je passe te faire une petite visite surprise 💕'},
        ev_toast_secured:      {en:'✅ Henhouse secured!',              fr:'✅ Poulailler sécurisé !'},
        ev_toast_stormgone:    {en:'☀️ The storm has passed!',          fr:'☀️ La tempête est passée !'},
        ev_storm_fear:         {en:'😰 Francis got scared: −5% on all gauges', fr:'😰 Francis a eu peur : −5% sur toutes les jauges'},
        ev_sick_choose:        {en:'Make your choice!',                  fr:'Fais ton choix !'},
        ev_sick_alarm:         {en:'🚨 HEALTH ALERT 🚨',                fr:'🚨 ALERTE SANITAIRE 🚨'},

        // ─── Quests (features) ───
        q_feed3:               {en:'Feed Francis 3 times',               fr:'Nourrir Francis 3 fois'},
        q_play2:               {en:'Play 2 times',                       fr:'Jouer 2 fois'},
        q_wash1:               {en:'Wash Francis once',                  fr:'Laver Francis 1 fois'},
        q_happy80:             {en:'Reach 80% happiness',                fr:'Atteindre 80% de bonheur'},
        q_caress5:             {en:'Pet Francis 5 times',                fr:'Caresser Francis 5 fois'},
        q_eggs5:               {en:'Collect 5 eggs',                     fr:'Récolter 5 œufs'},
        q_heal1:               {en:'Heal Francis once',                  fr:'Soigner Francis 1 fois'},
        q_study1:              {en:'Make Francis read once',             fr:'Faire lire Francis 1 fois'},
        q_find3:               {en:'Pick up 3 finds', fr:'Ramasser 3 trouvailles'},
        q_night2:              {en:'Pick up 2 finds at night', fr:'Ramasser 2 trouvailles la nuit'},
        q_done_toast:          {en:'🎯 Quest complete! Go claim it',     fr:'🎯 Quête accomplie ! Va la réclamer'},
        q_claim:               {en:'Claim +{r}🪙',                       fr:'Réclamer +{r}🪙'},
        q_claimed:             {en:'✅ Done',                            fr:'✅ Fait'},
        q_reward:              {en:'+{r}🪙',                             fr:'+{r}🪙'},
        q_coins_toast:         {en:'🪙 +{r} coins!',                     fr:'🪙 +{r} pièces !'},
        q_success_journal:     {en:'🎯 Quest done: {t} (+{r} 🪙)',       fr:'🎯 Quête réussie : {t} (+{r} 🪙)'},

        // ─── Garden (js/garden.js) ───
        g_note:                {en:'Everything here appears around the house, and helps you.', fr:'Tout ce que tu achètes ici s’installe autour de la maison, et te sert.'},
        g_parterre:            {en:'Flower bed', fr:'Parterre fleuri'},
        g_lanterne:            {en:'Lantern', fr:'Lanterne'},
        g_moulin:              {en:'Windmill', fr:'Moulin à vent'},
        g_epouvantail:         {en:'Scarecrow', fr:'Épouvantail'},
        g_nichoir:             {en:'Birdhouse', fr:'Nichoir'},
        g_puits:               {en:'Wishing well', fr:'Puits à souhaits'},
        ge_parterre:           {en:'Finds come twice as often by day.', fr:'Deux fois plus de trouvailles le jour.'},
        ge_lanterne:           {en:'Lights up at night, and finds come twice as often.', fr:'S’allume la nuit : deux fois plus de trouvailles.'},
        ge_moulin:             {en:'Turns with the wind. Tap it: it tells the weather to come.', fr:'Tourne avec le vent. Touche-le : il annonce le temps à venir.'},
        ge_epouvantail:        {en:'Scares the foxes: the hunter costs you half as much.', fr:'Effraie les renards : le chasseur te coûte moitié moins.'},
        ge_nichoir:            {en:'A blue tit moves in: more finds, day and night.', fr:'Une mésange s’installe : plus de trouvailles, jour et nuit.'},
        ge_puits:              {en:'One free wish a day: 60 to 800 coins.', fr:'Un vœu gratuit par jour : de 60 à 800 pièces.'},
        g_new:                 {en:'🌻 New in the garden: {o}!', fr:'🌻 Nouveau dans le jardin : {o} !'},
        g_journal:             {en:'🌻 New in the garden: {o}', fr:'🌻 Nouveau dans le jardin : {o}'},
        g_have:                {en:'You already have it', fr:'Tu l’as déjà'},
        g_forecast:            {en:'Coming up:', fr:'À venir :'},
        g_wish_ok:             {en:'⭐ Wish granted: +{n} 🪙', fr:'⭐ Vœu exaucé : +{n} 🪙'},
        g_wish_big:            {en:'🌟 A huge wish: +{n} 🪙!', fr:'🌟 Un vœu immense : +{n} 🪙 !'},
        g_wish_done:           {en:'⭐ One wish a day. Come back tomorrow!', fr:'⭐ Un vœu par jour. Reviens demain !'},
        g_wish_journal:        {en:'⭐ Wish granted at the well: +{n} 🪙', fr:'⭐ Vœu exaucé au puits : +{n} 🪙'},

        // ─── Finds (js/finds.js) ───
        fi_note:               {en:'Little treasures appear in the meadow. Tap them and Francis will run for them. Tap a shape for a clue.', fr:'De petits trésors apparaissent dans la prairie. Touche-les, Francis court les chercher. Touche une silhouette pour un indice.'},
        fi_new:                {en:'New in the album!', fr:'Nouveau dans l’album !'},
        fi_journal:            {en:'📖 Found: {f}', fr:'📖 Trouvé : {f}'},
        fi_page:               {en:'📖 Page “{p}” complete: +{n} 🪙!', fr:'📖 Page « {p} » complète : +{n} 🪙 !'},
        fi_all:                {en:'🏆 Album complete! +{n} 🪙', fr:'🏆 Album complet ! +{n} 🪙'},
        fp_soleil:             {en:'Sunshine', fr:'Beau temps'},
        fp_pluie:              {en:'Rain', fr:'Pluie'},
        fp_nuit:               {en:'Night', fr:'Nuit'},
        fp_saisons:            {en:'Seasons', fr:'Saisons'},
        fi_coccinelle:         {en:'Ladybird', fr:'Coccinelle'},
        fd_coccinelle:         {en:'She counts her spots, but never gets the same number.', fr:'Elle compte ses points, sans jamais trouver le même nombre.'},
        fh_coccinelle:         {en:'Comes out by day, in dry weather.', fr:'Sort le jour, par temps sec.'},
        fi_trefle:             {en:'Four-leaf clover', fr:'Trèfle à 4 feuilles'},
        fd_trefle:             {en:'Francis checked twice: there are four.', fr:'Francis a recompté deux fois : il y en a bien quatre.'},
        fh_trefle:             {en:'Hidden in the grass by day, in dry weather. Rather rare.', fr:'Caché dans l’herbe le jour, par temps sec. Plutôt rare.'},
        fi_plume:              {en:'Feather in the wind', fr:'Plume au vent'},
        fd_plume:              {en:'It isn’t one of his, he swears.', fr:'Elle n’est pas à lui, il le jure.'},
        fh_plume:              {en:'Flies in when the wind blows, by day.', fr:'S’envole jusqu’ici quand le vent souffle, le jour.'},
        fi_oeuf:               {en:'Golden egg', fr:'Œuf d’or'},
        fd_oeuf:               {en:'No hen has claimed it yet.', fr:'Aucune poule ne l’a encore réclamé.'},
        fh_oeuf:               {en:'By day, in any weather. Very, very rare.', fr:'Le jour, par tous les temps. Très, très rare.'},
        fi_ver:                {en:'Earthworm', fr:'Ver de terre'},
        fd_ver:                {en:'A little snack: +5% hunger.', fr:'Un petit en-cas : +5 % de faim.'},
        fh_ver:                {en:'Pokes its head out when the ground is wet.', fr:'Sort la tête quand la terre est mouillée.'},
        fi_escargot:           {en:'Snail', fr:'Escargot'},
        fd_escargot:           {en:'He left yesterday, he’s almost here.', fr:'Parti hier, il est presque arrivé.'},
        fh_escargot:           {en:'Goes for a walk in the rain.', fr:'Se promène sous la pluie.'},
        fi_champignon:         {en:'Mushroom', fr:'Champignon'},
        fd_champignon:         {en:'Lovely to look at. Not on the menu.', fr:'Joli à regarder. Pas au menu.'},
        fh_champignon:         {en:'Grows right after the rain, or in the mist.', fr:'Pousse juste après la pluie, ou dans la brume.'},
        fi_goutte:             {en:'Rainbow drop', fr:'Goutte d’arc-en-ciel'},
        fd_goutte:             {en:'It has fallen from the very end of the arc.', fr:'Tombée tout au bout de l’arc.'},
        fh_goutte:             {en:'Falls when there is a rainbow.', fr:'Tombe quand il y a un arc-en-ciel.'},
        fi_luisant:            {en:'Glow-worm', fr:'Ver luisant'},
        fd_luisant:            {en:'Francis’ night light.', fr:'La veilleuse de Francis.'},
        fh_luisant:            {en:'Shines in the grass on dry nights.', fr:'Brille dans l’herbe les nuits sèches.'},
        fi_chouette:           {en:'Owl feather', fr:'Plume de chouette'},
        fd_chouette:           {en:'She comes by at night, without a sound.', fr:'Elle passe la nuit, sans un bruit.'},
        fh_chouette:           {en:'Drops from the sky on dry nights.', fr:'Tombe du ciel les nuits sèches.'},
        fi_lune:               {en:'Moonflower', fr:'Fleur de lune'},
        fd_lune:               {en:'It closes as soon as Francis crows.', fr:'Elle se referme dès que Francis chante.'},
        fh_lune:               {en:'Opens on clear nights.', fr:'S’ouvre les nuits claires.'},
        fi_etoile:             {en:'Shooting star', fr:'Éclat d’étoile'},
        fd_etoile:             {en:'Still warm. Make a wish.', fr:'Encore tiède. Fais un vœu.'},
        fh_etoile:             {en:'Falls on clear nights. Rather rare.', fr:'Tombe les nuits claires. Plutôt rare.'},
        fi_cerisier:           {en:'Cherry blossom', fr:'Fleur de cerisier'},
        fd_cerisier:           {en:'Spring in a single flower.', fr:'Tout le printemps dans une fleur.'},
        fh_cerisier:           {en:'Falls on fine spring days.', fr:'Tombe les beaux jours de printemps.'},
        fi_papillon:           {en:'Butterfly', fr:'Papillon'},
        fd_papillon:           {en:'Francis chases it, but never very hard.', fr:'Francis le poursuit, sans trop insister.'},
        fh_papillon:           {en:'Flutters about on fine summer days.', fr:'Volette les beaux jours d’été.'},
        fi_gland:              {en:'Golden acorn', fr:'Gland doré'},
        fd_gland:              {en:'A squirrel is still looking for it.', fr:'Un écureuil le cherche encore.'},
        fh_gland:              {en:'Falls on fine autumn days.', fr:'Tombe les beaux jours d’automne.'},
        fi_cristal:            {en:'Snow crystal', fr:'Cristal de neige'},
        fd_cristal:            {en:'No two are alike.', fr:'Il n’y en a pas deux pareils.'},
        fh_cristal:            {en:'Falls with the winter snow.', fr:'Tombe avec la neige, en hiver.'},

        // ─── Guided tour (js/guide.js) ───
        gd_hi:                 {en:'Cock-a-doodle-doo, I’m Francis! Shall I show you how to earn coins, and what to spend them on?', fr:'Cocorico, moi c’est Francis ! Je te montre comment gagner des pièces, et comment les dépenser ?'},
        gd_tap:                {en:'Tap me! Every tap gives you a coin.', fr:'Touche-moi ! À chaque fois, tu gagnes une pièce.'},
        gd_find:               {en:'Oh, a find! Tap it and I’ll run for it.', fr:'Oh, une trouvaille ! Touche-la, je cours la chercher.'},
        gd_album:              {en:'There will be others, depending on the weather, the time and the season. My album keeps them all.', fr:'Il y en aura d’autres selon le temps, l’heure et la saison. Mon album les garde toutes.'},
        gd_care:               {en:'Look after me: that pays too. The envelope gives you 3 quests a day.', fr:'Occupe-toi de moi : ça rapporte aussi. L’enveloppe te donne 3 quêtes par jour.'},
        gd_roost:              {en:'My trick to earn loads of coins? Go to “Play”, pick “Roost Clicker” and tap as fast as you can!', fr:'Mon astuce pour gagner plein de pièces ? Va dans « Jouer », choisis « Roost Clicker » et tape le plus vite possible !'},
        gd_hens:               {en:'Now, spending! A hen for my pen costs 50 coins, and her eggs bring you more all the time.', fr:'Et pour dépenser ? Dans mon enclos, une poule coûte 50 pièces, et ses œufs t’en rapportent tout le temps.'},
        gd_house:              {en:'Here you can make my house bigger and decorate my garden: flowers, windmill, wishing well…', fr:'Ici, tu agrandis ma maison et tu décores mon jardin : fleurs, moulin, puits à souhaits…'},
        gd_gift:               {en:'Here are {n} coins to get you started. Have fun!', fr:'Tiens, {n} pièces pour bien démarrer. Amuse-toi bien !'},
        gd_end:                {en:'That’s it, you know everything. Have fun!', fr:'Voilà, tu sais tout. Amuse-toi bien !'},
        gd_next:               {en:'Next', fr:'Suivant'},
        gd_go:                 {en:'Let’s go!', fr:'C’est parti !'},
        gd_bye:                {en:'Thanks!', fr:'Merci !'},
        gd_skip:               {en:'Skip', fr:'Passer'},
        gd_busy:               {en:'Francis is busy, try again in a moment', fr:'Francis est occupé, réessaie dans un instant'},

        // ─── Journal (features) ───
        j_empty:               {en:'Francis\u2019 journal is empty for now. Go on adventures!', fr:'Le journal de Francis est vide pour l\u2019instant. Vis des aventures !'},
        j_day:                 {en:'📅 Day {n} — {line}',                fr:'📅 Jour {n} — {line}'},
        j_line1:               {en:'A new day begins for Francis.',      fr:'Une nouvelle journée commence pour Francis.'},
        j_line2:               {en:'Francis slept well and crows!',      fr:'Francis a bien dormi et chante le coq !'},
        j_line3:               {en:'The sun shines on the henhouse.',    fr:'Le soleil brille sur le poulailler.'},
        j_line4:               {en:'Francis feels great today.',         fr:'Francis se sent en pleine forme aujourd\u2019hui.'},
        j_line5:               {en:'Another day in the life of Francis!', fr:'Encore un jour de gagné dans la vie de Francis !'},

        // ─── Weather labels (features) ───
        w_rain:                {en:'🌧️ Rain — mood dropping',            fr:'🌧️ Pluie — humeur en baisse'},
        w_sun:                 {en:'☀️ Bright sun — Francis is boosted!', fr:'☀️ Grand soleil — Francis est boosté !'},
        w_night:               {en:'🌙 Calm night',                      fr:'🌙 Nuit calme'},
        w_storm:               {en:'⛈️ Thunderstorm — mood dropping',    fr:'⛈️ Orage — humeur en baisse'},
        w_snow:                {en:'❄️ It’s snowing!',                   fr:'❄️ Il neige !'},
        w_aurora:              {en:'🌌 Northern lights',                 fr:'🌌 Aurore boréale'},
        w_rainbow:             {en:'🌈 A rainbow!',                      fr:'🌈 Un arc-en-ciel !'},
        w_fog:                 {en:'🌫️ Morning mist',                    fr:'🌫️ Brume matinale'},
        w_wind:                {en:'🍃 Windy',                           fr:'🍃 Ça souffle !'},
        w_mild:                {en:'⛅ Mild weather',                     fr:'⛅ Temps doux'},

        // ─── Mars (« _m » : ce que devient un texte une fois sur Mars) ───
        ma_title:              {en:'Off to Mars?', fr:'Cap sur Mars ?'},
        ma_text:               {en:'Francis looks at his rocket, then at the sky. He has always dreamed of Mars. Will you go with him?', fr:'Francis regarde sa fusée, puis le ciel. Il rêve de Mars depuis toujours. Tu l’accompagnes ?'},
        ma_b1:                 {en:'A new world: two moons and blue sunsets', fr:'Un nouveau monde : deux lunes et des couchers de soleil bleus'},
        ma_b2:                 {en:'Light gravity: he bounces, and tires more slowly', fr:'Il est tout léger : il bondit et se fatigue moins vite'},
        ma_b3:                 {en:'New finds, and curious neighbours', fr:'De nouvelles trouvailles et des voisins curieux'},
        ma_b4:                 {en:'He keeps growing up there, with his garden and his hens. One-way trip!', fr:'Il continue de grandir là-bas, avec son jardin et ses poules. Aller simple !'},
        ma_go:                 {en:'Lift-off! 🚀', fr:'Décollage ! 🚀'},
        ma_later:              {en:'Later', fr:'Plus tard'},
        ma_tease:              {en:'It takes Francis to Mars!', fr:'Elle emmène Francis sur Mars !'},
        ma_s_walk:             {en:'Francis walks to his rocket…', fr:'Francis rejoint sa fusée…'},
        ma_s_board:            {en:'All aboard!', fr:'En voiture !'},
        ma_s_ignite:           {en:'Engines on…', fr:'Allumage des moteurs…'},
        ma_s_up:               {en:'Lift-off!', fr:'Décollage !'},
        ma_s_space:            {en:'Goodbye, Earth!', fr:'Au revoir, la Terre !'},
        ma_s_mars:             {en:'Mars, dead ahead!', fr:'Mars, droit devant !'},
        ma_s_entry:            {en:'Hold on to your beret!', fr:'Accroche ton béret !'},
        ma_s_land:             {en:'Gently… gently…', fr:'Doucement… doucement…'},
        ma_s_down:             {en:'We’ve landed!', fr:'On est arrivés !'},
        ma_first:              {en:'One small step for a rooster, one giant leap for the henhouse!', fr:'Un petit pas pour un coq, un bond de géant pour le poulailler !'},
        ma_welcome:            {en:'🔴 Welcome to Mars! +{n} 🪙', fr:'🔴 Bienvenue sur Mars ! +{n} 🪙'},
        ma_light:              {en:'I feel so light… Look how high I bounce!', fr:'Je me sens tout léger… Regarde comme je bondis !'},
        ma_journal:            {en:'🚀 Francis landed on Mars!', fr:'🚀 Francis s’est posé sur Mars !'},
        ma_say1:               {en:'Hello Houston? Francis here. All is well.', fr:'Allô Houston ? Ici Francis. Tout va bien.'},
        ma_say2:               {en:'The Earth looks tiny from here…', fr:'La Terre est toute petite, vue d’ici…'},
        ma_say3:               {en:'Here, the sunset is blue. Blue like my beret!', fr:'Ici, le soleil se couche en bleu. Bleu comme mon béret !'},
        ma_say4:               {en:'Two moons! Twice as many to crow at.', fr:'Deux lunes ! Deux fois plus de raisons de chanter.'},
        ma_say5:               {en:'Sand under my glasses, again…', fr:'Encore du sable sous mes lunettes…'},
        ma_say6:               {en:'I jump three times higher than on Earth!', fr:'Je saute trois fois plus haut que sur Terre !'},
        ma_say7:               {en:'I’m sure I saw a saucer go by.', fr:'Je suis sûr d’avoir vu passer une soucoupe.'},
        ma_say8:               {en:'First rooster on Mars. Not bad, eh?', fr:'Premier coq sur Mars. Pas mal, non ?'},
        ma_say9:               {en:'A little silence, a little sand, and you.', fr:'Un peu de silence, un peu de sable, et toi.'},
        ma_dream1:             {en:'Say… when do we leave for Mars? 🚀', fr:'Dis… on part quand, sur Mars ? 🚀'},
        ma_dream2:             {en:'My rocket is ready. Tap it when you are!', fr:'Ma fusée est prête. Touche-la quand tu veux !'},
        ma_dream3:             {en:'Up there, a little red dot is waiting for me…', fr:'Là-haut, un petit point rouge m’attend…'},
        w_dust:                {en:'🌪️ Dust storm — mood dropping', fr:'🌪️ Tempête de sable — humeur en baisse'},
        w_blue:                {en:'🌇 A blue sunset', fr:'🌇 Un coucher de soleil bleu'},
        w_frost:               {en:'❄️ Morning frost, −80 °C', fr:'❄️ Givre du matin, −80 °C'},
        w_sun_m:               {en:'☀️ Martian sun — Francis is boosted!', fr:'☀️ Soleil martien — Francis est boosté !'},
        w_night_m:             {en:'🌙 Two moons in the sky', fr:'🌙 Deux lunes dans le ciel'},
        w_mild_m:              {en:'🔴 Ochre sky', fr:'🔴 Ciel ocre'},
        ev_mar_title:          {en:'A saucer has landed!', fr:'Une soucoupe s’est posée !'},
        ev_mar_text:           {en:'A little Martian waves at Francis. What do you do?', fr:'Un petit Martien fait signe à Francis. Que fais-tu ?'},
        ev_mar_c1:             {en:'Offer a baguette 🥖', fr:'Offrir une baguette 🥖'},
        ev_mar_c2:             {en:'Dance together 🎶', fr:'Danser ensemble 🎶'},
        ev_mar_r1:             {en:'Catch, a baguette!', fr:'Et hop, une baguette !'},
        ev_mar_r2:             {en:'Let’s dance!', fr:'En piste !'},
        ev_mar_thanks:         {en:'👽 He loves it! +{n} 🪙', fr:'👽 Il adore ! +{n} 🪙'},
        ev_mar_friends:        {en:'👽 New friend! +40% play, +20% love', fr:'👽 Un nouvel ami ! +40% jeu, +20% amour'},
        ev_storm_title_m:      {en:'Giant dust storm!', fr:'Tempête de sable géante !'},
        ev_storm_text_m:       {en:'Whirlwinds of red dust are coming! What do you do?', fr:'Des tourbillons de poussière rouge arrivent ! Que fais-tu ?'},
        ev_storm_c1_m:         {en:'Shelter in the rocket 🚀', fr:'S’abriter dans la fusée 🚀'},
        ev_band_shelter_m:     {en:'🚀 Francis is safe in his rocket', fr:'🚀 Francis est à l’abri dans sa fusée'},
        ev_storm_death_m:      {en:'Carried off by a dust storm', fr:'Emporté par une tempête de sable'},
        ev_sick_title_m:       {en:'MARTIAN VIRUS!', fr:'VIRUS MARTIEN !'},
        ev_sick_text_m:        {en:'A strange green virus is going around. Do you vaccinate Francis?', fr:'Un drôle de virus vert rôde dans le coin. Vaccines-tu Francis ?'},
        ev_friend_text_m:      {en:'Chantal took the shuttle to come and see him!', fr:'Chantal a pris la navette pour venir le voir !'},
        ev_friend_bubble_m:    {en:'Hello my friend! What a journey! I had to see you 💕', fr:'Coucou mon ami ! Quel voyage ! Il fallait que je te voie 💕'},
        ge_epouvantail_m:      {en:'Makes the Martians laugh: their gifts are doubled.', fr:'Fait rire les Martiens : leurs cadeaux sont doublés.'},
        fp_mars:               {en:'On Mars', fr:'Sur Mars'},
        fi_fossile:            {en:'Martian fossil', fr:'Fossile martien'},
        fd_fossile:            {en:'So there was a sea here, long ago.', fr:'Il y avait donc une mer ici, il y a longtemps.'},
        fh_fossile:            {en:'Only on Mars, by day.', fr:'Rien que sur Mars, le jour.'},
        fi_robot:              {en:'Lost little robot', fr:'Petit robot perdu'},
        fd_robot:              {en:'It had been taking photos all alone for years. Now it has company.', fr:'Il prenait des photos tout seul depuis des années. Il a enfin de la compagnie.'},
        fh_robot:              {en:'Rolls about on Mars, by day.', fr:'Se promène sur Mars, le jour.'},
        fi_meteorite:          {en:'Meteorite', fr:'Météorite'},
        fd_meteorite:          {en:'Still warm. Don’t put it in your pocket.', fr:'Encore tiède. À ne pas mettre dans sa poche.'},
        fh_meteorite:          {en:'Falls on Mars, at night.', fr:'Tombe sur Mars, la nuit.'},
        fi_rose:               {en:'Desert rose', fr:'Rose des sables'},
        fd_rose:               {en:'A flower of sand that never wilts.', fr:'Une fleur de sable qui ne fane jamais.'},
        fh_rose:               {en:'Only on Mars, during a dust storm or in the morning frost.', fr:'Rien que sur Mars, pendant une tempête de sable ou dans le givre du matin.'},

        // ─── Minigames (Attrape les grains) ───
        mg_grains_title:       {en:'Catch the grains! 🌾',               fr:'Attrape les grains ! 🌾'},
        mg_grains_h:           {en:'Catch the grains',                   fr:'Attrape les grains'},
        mg_grains_p:           {en:'Tap the food that appears!<br>🌾 = +1 · 🌽🥖🧀 = +2 · 💀 = penalty<br>Each item caught fills the <b>Play</b> gauge 🎮', fr:'Tape sur les aliments qui apparaissent !<br>🌾 = +1 · 🌽🥖🧀 = +2 · 💀 = malus<br>Chaque aliment attrapé remplit la jauge <b>Jeu</b> 🎮'},
        mg_go:                 {en:'Let\u2019s go! 🐓',                   fr:'C\u2019est parti ! 🐓'},
        mg_grains_score:       {en:'Score: {s}',                         fr:'Score : {s}'},
        mg_grains_result:      {en:'🎮 +{j}% play gauge',                fr:'🎮 +{j}% jauge jeu'},
        mg_collect:            {en:'Collect! 🐓',                        fr:'Récolter ! 🐓'},

        // ─── Health alerts (app) ───
        al_50:                 {en:'⚠️ Francis isn\u2019t doing well ({b}%)!', fr:'⚠️ Francis ne va pas bien ({b}%) !'},
        al_25:                 {en:'🚨 ALERT: Francis is doing very badly ({b}%)!', fr:'🚨 ALERTE : Francis va très mal ({b}%) !'},
        al_10:                 {en:'💀 CRITICAL DANGER: Francis is in mortal danger ({b}%)!', fr:'💀 DANGER CRITIQUE : Francis est en danger de mort ({b}%) !'},
        al_5:                  {en:'☠️ ABSOLUTE EMERGENCY! Francis is dying ({b}%)!!', fr:'☠️ URGENCE ABSOLUE ! Francis agonise ({b}%) !!'},
        al_0:                  {en:'😇 The reaper has come... Our deepest condolences.', fr:'😇 La faucheuse est passée... Toutes nos condoléances.'},
        cause_hungry:          {en:'He\u2019s starving!',                 fr:'Il a super faim !'},
        cause_tired:           {en:'He\u2019s exhausted!',                fr:'Il est épuisé !'},
        cause_sick:            {en:'He\u2019s very sick!',                fr:'Il est très malade !'},
        cause_dirty:           {en:'His hygiene is critical!',            fr:'Son hygiène est critique !'},
        cause_lonely:          {en:'He feels abandoned!',                 fr:'Il se sent abandonné !'},
        cause_bored:           {en:'He\u2019s bored!',                    fr:'Il s\u2019ennuie !'},
        born_notif:            {en:'🐣 Francis is born!',                 fr:'🐣 Francis est né !'},

        // ─── Engine action messages ───
        m_feed:                {en:'🍽️ {f}!',                           fr:'🍽️ {f} !'},
        m_fun:                 {en:'🎮 Fun!',                            fr:'🎮 Fun !'},
        m_nap_stop:            {en:'⏹️ Nap interrupted',                 fr:'⏹️ Sieste interrompue'},
        m_sleep:               {en:'💤 Sleepy time...',                  fr:'💤 Dodo...'},
        m_injection:           {en:'💉 Shot!',                           fr:'💉 Piqûre !'},
        m_pill:                {en:'💊 Pill!',                           fr:'💊 Cachet !'},
        m_nothing_clean:       {en:'Nothing to clean!',                  fr:'Rien à nettoyer !'},
        m_clean:               {en:'🧹 Clean!',                          fr:'🧹 Propre !'},
        m_shower:              {en:'🚿 Shower!',                         fr:'🚿 Douche !'},
        m_visit:               {en:'💕 {h}!',                            fr:'💕 {h} !'},
        m_read:                {en:'📖 Reading!',                        fr:'📖 Lecture !'},
        m_intellect:           {en:'🧠 +{n} intellect',                  fr:'🧠 +{n} intellect'},
        m_house:               {en:'🏠 {h}!',                            fr:'🏠 {h} !'},
        m_max_reached:         {en:'Max reached!',                       fr:'Max atteint !'},
        m_not_enough:          {en:'Not enough 🪙 ({c})',                fr:'Pas assez de 🪙 ({c})'},
        m_free:                {en:'Free',                               fr:'Gratuit'},
        cheat_coins:           {en:'💰 +50000 coins!',                   fr:'💰 +50000 pièces !'},
        info_stage:            {en:'Stage',                              fr:'Stade'},
        info_age:              {en:'Age',                                fr:'Âge'},
        food_plus:             {en:'+{n}🌾',                             fr:'+{n}🌾'},

        // ─── Death causes ───
        cause_famine:          {en:'Starvation',                        fr:'Famine'},
        cause_illness:         {en:'Illness',                           fr:'Maladie'},
        cause_depression:      {en:'Depression',                        fr:'Dépression'},
        cause_exhaustion:      {en:'Exhaustion',                        fr:'Épuisement'},
        cause_septicemia:      {en:'Immune collapse',                   fr:'Épuisement immunitaire'},
        cause_unknown:         {en:'unknown',                           fr:'inconnue'},
        m_gone:                {en:'Francis is no longer here...',       fr:'Francis n\u2019est plus là...'},

        // ─── Scene activity labels (renderer) ───
        lbl_eating:            {en:'🍽️ Francis is eating',               fr:'🍽️ Francis mange'},
        lbl_reading:           {en:'📖 Francis is reading',              fr:'📖 Francis lit'},
        lbl_washing:           {en:'🚿 Francis is washing',             fr:'🚿 Francis se lave'},
        lbl_cleaning:          {en:'🧹 Cleaning',                        fr:'🧹 Nettoyage'},
        lbl_healing:           {en:'🚨 Treatment in progress',           fr:'🚨 Soin en cours'},
        lbl_brushing:          {en:'🪥 Francis is brushing',             fr:'🪥 Francis se brosse'},
        lbl_intimate:          {en:'💕 Tender moment',                   fr:'💕 Moment intime'},
        lbl_sleeping:          {en:'💤 Francis is sleeping',             fr:'💤 Francis dort'},

        // ─── Farm / enclosure (farm.js) ───
        f_pen_full:            {en:'Pen full! (max {n})',                fr:'Enclos plein ! (max {n})'},
        f_need:                {en:'You need {c} 🪙 (you have {h})',     fr:'Il faut {c} 🪙 (tu as {h})'},
        f_new_hen:             {en:'🐔 New hen! ({h}/{m})',               fr:'🐔 Nouvelle poule ! ({h}/{m})'},
        f_no_hens:             {en:'No hens!',                           fr:'Pas de poules !'},
        f_fed:                 {en:'🌾 Pen fed!',                        fr:'🌾 Enclos nourri !'},
        f_cleaned:             {en:'🧹 Pen cleaned!',                    fr:'🧹 Enclos nettoyé !'},
        f_hens_died:           {en:'💀 {n} hen(s) died of Francis\u2019 sorrow!', fr:'💀 {n} poule(s) ont succombé au chagrin de Francis !'},
        f_no_eggs:             {en:'No eggs to collect',                 fr:'Aucun œuf à ramasser'},
        f_eggs_coins:          {en:'🥚→🪙 +{n} coins!',                  fr:'🥚→🪙 +{n} pièces !'},

        // ─── Catch food game ───
        mg_catch_title:        {en:'Catch the food! 🌽',                 fr:'Attrape la nourriture ! 🌽'},
        mg_catch_intro:        {en:'<div class="mini-intro"><div style="font-size:54px">🌽</div><h3>Catch the food</h3><p>Hold your finger on Francis and move him<br>to catch the falling food!<br>⚠️ Avoid the <b>☠️ poison</b> (or you lose)<br>Reward: <b>+30% play</b> 🎮 and <b>hunger</b> 🍽️</p><button class="mini-btn" id="mg-start">Let\u2019s go! 🐓</button></div>',
                                fr:'<div class="mini-intro"><div style="font-size:54px">🌽</div><h3>Attrape la nourriture</h3><p>Maintiens le doigt sur Francis et déplace-le<br>pour attraper la nourriture qui tombe !<br>⚠️ Évite le <b>☠️ poison</b> (sinon perdu)<br>Gain : <b>+30% jeu</b> 🎮 et <b>faim</b> 🍽️</p><button class="mini-btn" id="mg-start">C\u2019est parti ! 🐓</button></div>'},
        mg_poison_title:       {en:'Poison caught!',                     fr:'Poison attrapé !'},
        mg_poison_desc:        {en:'No reward this time...<br>Avoid the ☠️ next time!', fr:'Aucun gain cette fois...<br>Évite le ☠️ la prochaine fois !'},
        mg_too_bad:            {en:'Too bad 🐓',                         fr:'Dommage 🐓'},
        mg_caught:             {en:'Caught: {n}',                        fr:'Attrapés : {n}'},
        mg_catch_result:       {en:'🎮 +30% play<br>🍽️ +{f}% hunger',    fr:'🎮 +30% jeu<br>🍽️ +{f}% faim'},
        mg_harvest:            {en:'Collect! 🐓',                        fr:'Récolter ! 🐓'},

        // ─── Roost clicker ───
        mg_roost_title:        {en:'Roost Clicker! 👆',                  fr:'Roost Clicker ! 👆'},
        mg_roost_intro:        {en:'<div class="mini-intro"><div style="font-size:54px">👆</div><h3>Roost Clicker</h3><p>Tap Francis as much as you can in 60 seconds!<br>Each tap earns coins: <b>×2</b> by default,<br><b>×3 past 500 coins</b>, <b>×4 past 1000 coins</b> 🪙<br>and you gain <b>+20% in the Play gauge</b> 🎮</p><button class="mini-btn" id="mg-start">Let\u2019s go! 🐓</button></div>',
                                fr:'<div class="mini-intro"><div style="font-size:54px">👆</div><h3>Roost Clicker</h3><p>Tapote Francis un max en 60 secondes !<br>Chaque tap rapporte des pièces : <b>×2</b> par défaut,<br><b>×3 au-delà de 500 pièces</b>, <b>×4 au-delà de 1000 pièces</b> 🪙<br>et tu gagnes <b>+20% dans la jauge Jeu</b> 🎮</p><button class="mini-btn" id="mg-start">C\u2019est parti ! 🐓</button></div>'},
        mg_roost_coins:        {en:'{n} coins (×2!)',                    fr:'{n} pièces (×2 !)'},
        mg_roost_result:       {en:'🪙 +{c} coins<br>🎮 +20% play',      fr:'🪙 +{c} pièces<br>🎮 +20% jeu'},

        // ─── Tic-tac-toe ───
        mg_morpion_title:      {en:'Tic-tac-toe vs Bot ⭕',              fr:'Morpion vs Bot ⭕'},
        mg_your_turn:          {en:'Your move! You are ❌',              fr:'À toi de jouer ! Tu es ❌'},
        mg_bot_thinking:       {en:'🤖 The bot is thinking... ',         fr:'🤖 Le bot réfléchit... '},
        mg_bot_won:            {en:'The bot won! 🤖',                    fr:'Le bot a gagné ! 🤖'},
        mg_you_won:            {en:'🎉 You won!',                        fr:'🎉 Tu as gagné !'},
        mg_draw:               {en:'Draw! 🤝',                           fr:'Match nul ! 🤝'},

        // ─── Sudoku ───
        mg_sudoku_title:       {en:'Mini Sudoku 🧠',                     fr:'Mini Sudoku 🧠'},
        mg_solved:             {en:'Solved!',                            fr:'Résolu !'},
        mg_brilliant:          {en:'Brilliant! 🐓',                      fr:'Brillant ! 🐓'},
        mg_retry:              {en:'Try again...',                       fr:'Réessayer...'},
        mg_too_many:           {en:'Too many mistakes!',                  fr:'Trop d\u2019erreurs !'},
        mg_sudoku_stats:       {en:'Time: {t}s · Intellect bonus: +{b}',  fr:'Temps : {t}s · Bonus intellect : +{b}'},

        // ─── Wallet / $FRANC holder ───
        holder_connect:        {en:'Connect Wallet →',                   fr:'Connecter Wallet →'},
        holder_checking:       {en:'Checking…',                          fr:'Vérification…'},
        holder_connected:      {en:'$FRANC HOLDER · UNLIMITED',          fr:'$FRANC HOLDER · ILLIMITÉ'},
        holder_connected_sub:  {en:'✅ {bal} $FRANC detected',           fr:'✅ {bal} $FRANC détecté'},
        wConnected:            {en:'Connected',                         fr:'Connecté'},
        holder_nofranc:        {en:'No $FRANC found — tap to retry',     fr:'Aucun $FRANC — touchez pour réessayer'},
        holder_disconnected:   {en:'Tap to connect & unlock',            fr:'Touchez pour connecter & débloquer'},
        wallet_btn_unlocked:   {en:'$FRANC HOLDER · UNLIMITED ✅',        fr:'$FRANC HOLDER · ILLIMITÉ ✅'},
        wallet_btn_locked:     {en:'$FRANC HOLDER · UNLIMITED 🔒',        fr:'$FRANC HOLDER · ILLIMITÉ 🔒'},
        t_wallet_checking:     {en:'⏳ Checking $FRANC…',                 fr:'⏳ Vérification $FRANC…'},
        t_wallet_ok_franc:     {en:'✅ $FRANC holder — unlimited unlocked!', fr:'✅ Holder $FRANC — illimité débloqué !'},
        t_wallet_no_franc:     {en:'⚠️ Wallet linked but no $FRANC found', fr:'⚠️ Wallet lié mais aucun $FRANC trouvé'},

        // ─── Gate (fin du stade poussin sans $FRANC) ───
        gate_title:            {en:'🔒 The chick has grown up',          fr:'🔒 Le poussin a grandi'},
        gate_text:             {en:'Francis can\u2019t go further without $FRANC. Hold $FRANC to unlock unlimited evolution, events and buildings.', fr:'Francis ne peut aller plus loin sans $FRANC. Détenez du $FRANC pour débloquer l\u2019évolution illimitée, les événements et les bâtiments.'},
        gate_reaper_line:      {en:'To unlock the $FRANC Holder features, connect a wallet holding $FRANC.', fr:'Pour débloquer les features $FRANC Holder, connectez un wallet détenant du $FRANC.'},
        gate_connect:          {en:'🔗 Connect $FRANC wallet',           fr:'🔗 Connecter wallet $FRANC'},
        gate_restart:          {en:'Restart as a chick →',               fr:'Recommencer en poussin →'}
    },

    DIALOGUES:{
        faim:{
            fr:['J\u2019ai la dalle ! 🌾','Du grain, stp...','Mon ventre gargouille...','Nourris-moi ! Je dépéris !','Je mangerais bien un croissant... 🥐','Mon estomac crie famine !','Un grain... juste un grain...','Par Toutatis, du maïs !','Même une miette ferait l\u2019affaire...','Le frigo est vide ou quoi ?'],
            en:['I\u2019m starving! 🌾','Some grain, please...','My tummy is rumbling...','Feed me! I\u2019m wasting away!','I could go for a croissant... 🥐','My stomach is screaming!','One grain... just one grain...','By Toutatis, give me corn!','Even a crumb would do...','Is the fridge empty or what?']
        },
        fatigue:{
            fr:['Zzz... même les coqs dorment...','Je pique du bec...','Trop fatigué pour chanter... 😴','Une bonne sieste, vite !','Mes paupières sont lourdes...','Je tiens plus debout...','Un lit, par pitié !','Je bâille sans arrêt...','Mon énergie est à zéro !','Même les poules dorment mieux...'],
            en:['Zzz... even roosters sleep...','I\u2019m nodding off...','Too tired to crow... 😴','A good nap, quick!','My eyelids are heavy...','I can\u2019t stand anymore...','A bed, please!','I keep yawning...','My energy is at zero!','Even the hens sleep better...']
        },
        sale:{
            fr:['Ça pue ici... C\u2019est moi ? 🤢','Une douche, et vite !','Mon plumage est dans un état !','Je suis sale comme un cochon...','Beurk, je sens le poulailler...','Mes plumes collent... 🧼','Faut que je me lave, là !','L\u2019hygiène, c\u2019est important !','Mon béret est tout crado...','Même les mouches me fuient !'],
            en:['It stinks here... Is it me? 🤢','A shower, quick!','My feathers are a mess!','I\u2019m filthy as a pig...','Yuck, I smell like the henhouse...','My feathers are sticky... 🧼','I really need to wash!','Hygiene matters!','My beret is all grimy...','Even the flies avoid me!']
        },
        triste:{
            fr:['Personne ne me voit... 😢','Un coq sans ami est perdu.','Je me sens bien seul...','Un câlin, ça fait du bien...','Où sont mes amis ?','Mon cœur est lourd...','La solitude, c\u2019est dur...','Quelqu\u2019un veut bien jouer ?','Je m\u2019ennuie tout seul...','Un peu d\u2019amour svp... 💔'],
            en:['Nobody sees me... 😢','A rooster without a friend is lost.','I feel so lonely...','A hug feels good...','Where are my friends?','My heart feels heavy...','Loneliness is hard...','Anyone want to play?','I\u2019m bored all alone...','A little love please... 💔']
        },
        malade:{
            fr:['Côt côt... *tousse*...','Au secours ! 🏥','J\u2019ai besoin d\u2019un médecin... 💉','Je me sens tout flagada...','Ma crête est toute pâle...','J\u2019ai mal partout...','Docteur ! Docteur !','Un cachet, vite !','Je ne me sens pas bien du tout...','Mes plumes tombent...'],
            en:['Cluck cluck... *cough*...','Help! 🏥','I need a doctor... 💉','I feel all weak...','My comb looks pale...','I hurt all over...','Doctor! Doctor!','A pill, quick!','I don\u2019t feel well at all...','My feathers are falling out...']
        },
        jeu:{
            fr:['Je m\u2019ennuie ! 🎮','On joue à quoi ?','Un sudoku peut-être ?','Rien à faire ici...','Où est ma manette ?','C\u2019est long sans jeu...','Même un livre ferait l\u2019affaire 📖','Stimulez mon intellect !','Je vais rouiller sans activité !','On fait un mini-jeu ?'],
            en:['I\u2019m bored! 🎮','What shall we play?','Maybe a sudoku?','Nothing to do here...','Where\u2019s my controller?','It\u2019s long without games...','Even a book would do 📖','Stimulate my mind!','I\u2019ll rust without activity!','Shall we play a mini-game?']
        },
        enclos:{
            fr:['Les poules ont faim !','L\u2019enclos est sale...','Mes poules ont besoin d\u2019attention !','Vérifie l\u2019enclos stp...','Les œufs n\u2019attendent pas !','L\u2019hygiène de l\u2019enclos... 😬','Nourris les poules !'],
            en:['The hens are hungry!','The pen is dirty...','My hens need attention!','Check the pen please...','The eggs won\u2019t wait!','The pen\u2019s hygiene... 😬','Feed the hens!']
        }
    },

    init:function(){
        var saved=null;
        try{saved=localStorage.getItem('francis_lang');}catch(e){}
        this.lang=(saved==='fr'||saved==='en')?saved:'en';
        this.apply();
    },

    set:function(lang){
        if(lang!=='fr'&&lang!=='en')return;
        this.lang=lang;
        try{localStorage.setItem('francis_lang',lang);}catch(e){}
        try{document.documentElement.lang=lang;}catch(e){}
        this.apply();
        for(var i=0;i<this._listeners.length;i++){try{this._listeners[i](lang);}catch(e){}}
    },

    onChange:function(fn){if(typeof fn==='function')this._listeners.push(fn);},

    t:function(key,vars){
        var entry=(typeof Mars!=='undefined'&&Mars.here()&&this.DICT[key+'_m'])||this.DICT[key]; // « _m » : la version de Mars, s'il y en a une
        var s=entry?(entry[this.lang]||entry.en):key;
        if(vars){for(var k in vars){if(vars.hasOwnProperty(k))s=s.split('{'+k+'}').join(vars[k]);}}
        return s;
    },

    // Applique les traductions aux éléments [data-i18n] / [data-i18n-html]
    apply:function(root){
        root=root||document;
        var els=root.querySelectorAll('[data-i18n]');
        for(var i=0;i<els.length;i++){
            var key=els[i].getAttribute('data-i18n');
            els[i].textContent=this.t(key);
        }
        var hels=root.querySelectorAll('[data-i18n-html]');
        for(var j=0;j<hels.length;j++){
            var hk=hels[j].getAttribute('data-i18n-html');
            hels[j].innerHTML=this.t(hk);
        }
    }
};
