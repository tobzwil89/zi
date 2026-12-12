// Beispielsätze zu HSK 1 (neu), ein Satz pro Wort in derselben Reihenfolge wie words.js:
// Wort | Satz | Pinyin | Deutsch
const SENTENCES_RAW = `
爱|我爱我的家人。|Wǒ ài wǒ de jiārén.|Ich liebe meine Familie.
吧|我们去吃饭吧。|Wǒmen qù chī fàn ba.|Lass uns essen gehen.
八|现在八点。|Xiànzài bā diǎn.|Es ist jetzt acht Uhr.
爸爸|我爸爸是医生。|Wǒ bàba shì yīshēng.|Mein Papa ist Arzt.
百|这个一百块。|Zhège yìbǎi kuài.|Das kostet hundert Yuan.
白天|我白天工作。|Wǒ báitiān gōngzuò.|Ich arbeite tagsüber.
半|现在三点半。|Xiànzài sān diǎn bàn.|Es ist jetzt halb vier.
包子|我想吃包子。|Wǒ xiǎng chī bāozi.|Ich möchte Baozi essen.
杯子|这是我的杯子。|Zhè shì wǒ de bēizi.|Das ist mein Glas.
本|我买了两本书。|Wǒ mǎi le liǎng běn shū.|Ich habe zwei Bücher gekauft.
边|饭店在水边。|Fàndiàn zài shuǐ biān.|Das Restaurant liegt am Wasser.
病|他的病好了。|Tā de bìng hǎo le.|Er ist wieder gesund.
不|我不是老师。|Wǒ bú shì lǎoshī.|Ich bin kein Lehrer.
不客气|谢谢！不客气。|Xièxie! Bú kèqi.|Danke! Gern geschehen.
不要|不要去那儿。|Búyào qù nàr.|Geh nicht dorthin.
菜|我们点菜吧。|Wǒmen diǎn cài ba.|Lass uns bestellen.
茶|你想喝茶吗？|Nǐ xiǎng hē chá ma?|Möchtest du Tee trinken?
唱|她很喜欢唱歌。|Tā hěn xǐhuan chàng gē.|Sie singt sehr gern.
超市|超市里东西很多。|Chāoshì lǐ dōngxi hěn duō.|Im Supermarkt gibt es sehr viel.
车|这是你的车吗？|Zhè shì nǐ de chē ma?|Ist das dein Auto?
吃|你吃饭了吗？|Nǐ chī fàn le ma?|Hast du schon gegessen?
穿|今天很冷，多穿点儿。|Jīntiān hěn lěng, duō chuān diǎnr.|Heute ist es kalt, zieh dich warm an.
出租车|我们坐出租车去吧。|Wǒmen zuò chūzūchē qù ba.|Lass uns mit dem Taxi fahren.
大|这个房间很大。|Zhège fángjiān hěn dà.|Dieses Zimmer ist sehr groß.
打电话|晚上给我打电话。|Wǎnshang gěi wǒ dǎ diànhuà.|Ruf mich am Abend an.
大家|大家好！|Dàjiā hǎo!|Hallo zusammen!
到|我们到了。|Wǒmen dào le.|Wir sind da.
大学|他在中国上大学。|Tā zài Zhōngguó shàng dàxué.|Er studiert in China.
大学生|我是大学生。|Wǒ shì dàxuéshēng.|Ich bin Student.
的|这是谁的手机？|Zhè shì shéi de shǒujī?|Wessen Handy ist das?
第|这是我第一次来中国。|Zhè shì wǒ dì yī cì lái Zhōngguó.|Ich bin zum ersten Mal in China.
店|这个店很小。|Zhège diàn hěn xiǎo.|Dieser Laden ist sehr klein.
点|我们三点见。|Wǒmen sān diǎn jiàn.|Wir treffen uns um drei.
电话|你的电话是多少？|Nǐ de diànhuà shì duōshao?|Wie ist deine Telefonnummer?
电脑|我的电脑在桌子上。|Wǒ de diànnǎo zài zhuōzi shang.|Mein Computer liegt auf dem Tisch.
电视|爸爸在看电视。|Bàba zài kàn diànshì.|Papa sieht fern.
电影|我们去看电影吧。|Wǒmen qù kàn diànyǐng ba.|Lass uns einen Film schauen gehen.
电影院|电影院在哪儿？|Diànyǐngyuàn zài nǎr?|Wo ist das Kino?
弟弟|我弟弟十岁。|Wǒ dìdi shí suì.|Mein jüngerer Bruder ist zehn.
东西|我想买东西。|Wǒ xiǎng mǎi dōngxi.|Ich möchte einkaufen.
都|我们都是学生。|Wǒmen dōu shì xuésheng.|Wir sind alle Studenten.
读|请读一下。|Qǐng dú yíxià.|Lies es bitte einmal vor.
对|你说得对。|Nǐ shuō de duì.|Du hast recht.
对不起|对不起，我来晚了。|Duìbuqǐ, wǒ lái wǎn le.|Entschuldigung, ich bin zu spät.
多|你多吃一点儿。|Nǐ duō chī yìdiǎnr.|Iss noch ein bisschen mehr.
多少|这个多少钱？|Zhège duōshao qián?|Wie viel kostet das?
读书|他在大学读书。|Tā zài dàxué dúshū.|Er studiert an der Uni.
二|十二点我们吃午饭。|Shí'èr diǎn wǒmen chī wǔfàn.|Um zwölf essen wir zu Mittag.
儿子|他儿子三岁。|Tā érzi sān suì.|Sein Sohn ist drei.
饭|你做的饭真好吃。|Nǐ zuò de fàn zhēn hǎochī.|Dein Essen ist wirklich lecker.
饭店|这个饭店很贵。|Zhège fàndiàn hěn guì.|Dieses Restaurant ist sehr teuer.
房间|我的房间很小。|Wǒ de fángjiān hěn xiǎo.|Mein Zimmer ist sehr klein.
非常|我非常高兴。|Wǒ fēicháng gāoxìng.|Ich freue mich sehr.
飞机|飞机几点到？|Fēijī jǐ diǎn dào?|Wann landet das Flugzeug?
分|现在八点十分。|Xiànzài bā diǎn shí fēn.|Es ist jetzt zehn nach acht.
分钟|我休息十分钟。|Wǒ xiūxi shí fēnzhōng.|Ich mache zehn Minuten Pause.
高兴|认识你很高兴。|Rènshi nǐ hěn gāoxìng.|Freut mich, dich kennenzulernen.
个|你要几个？|Nǐ yào jǐ ge?|Wie viele möchtest du?
歌|这个歌很好听。|Zhège gē hěn hǎotīng.|Dieses Lied ist sehr schön.
哥哥|我有一个哥哥。|Wǒ yǒu yí ge gēge.|Ich habe einen älteren Bruder.
给|我给你打电话。|Wǒ gěi nǐ dǎ diànhuà.|Ich rufe dich an.
公司|你在哪个公司工作？|Nǐ zài nǎge gōngsī gōngzuò?|In welcher Firma arbeitest du?
工作|他工作很忙。|Tā gōngzuò hěn máng.|Er hat bei der Arbeit viel zu tun.
狗|那个狗很大。|Nàge gǒu hěn dà.|Der Hund dort ist sehr groß.
贵|太贵了！|Tài guì le!|Zu teuer!
国|你是哪国人？|Nǐ shì nǎ guó rén?|Aus welchem Land kommst du?
还|我还没吃饭。|Wǒ hái méi chī fàn.|Ich habe noch nicht gegessen.
孩子|他们有两个孩子。|Tāmen yǒu liǎng ge háizi.|Sie haben zwei Kinder.
汉语|我在学汉语。|Wǒ zài xué Hànyǔ.|Ich lerne gerade Chinesisch.
汉字|我不会写汉字。|Wǒ bú huì xiě Hànzì.|Ich kann keine Schriftzeichen schreiben.
号|今天几号？|Jīntiān jǐ hào?|Der Wievielte ist heute?
好|好的，没问题。|Hǎo de, méi wèntí.|In Ordnung, kein Problem.
好吃|这个包子很好吃。|Zhège bāozi hěn hǎochī.|Dieses Baozi ist sehr lecker.
好看|这件衣服很好看。|Zhè jiàn yīfu hěn hǎokàn.|Dieses Kleidungsstück sieht schön aus.
好听|她说话很好听。|Tā shuōhuà hěn hǎotīng.|Sie hat eine schöne Stimme.
好玩儿|中国很好玩儿。|Zhōngguó hěn hǎowánr.|In China macht es viel Spaß.
和|我和朋友去中国。|Wǒ hé péngyou qù Zhōngguó.|Ich fahre mit einem Freund nach China.
喝|你想喝什么？|Nǐ xiǎng hē shénme?|Was möchtest du trinken?
很|我很喜欢你。|Wǒ hěn xǐhuan nǐ.|Ich mag dich sehr.
后|饭后我们去看电影。|Fàn hòu wǒmen qù kàn diànyǐng.|Nach dem Essen gehen wir ins Kino.
回|你几点回来？|Nǐ jǐ diǎn huílai?|Wann kommst du zurück?
会|明天会下雨吗？|Míngtiān huì xiàyǔ ma?|Wird es morgen regnen?
火车|火车几点开？|Huǒchē jǐ diǎn kāi?|Wann fährt der Zug ab?
几|你家有几个人？|Nǐ jiā yǒu jǐ ge rén?|Wie viele seid ihr in deiner Familie?
家|我想回家。|Wǒ xiǎng huí jiā.|Ich will nach Hause.
见|明天见！|Míngtiān jiàn!|Bis morgen!
件|我买了一件衣服。|Wǒ mǎi le yí jiàn yīfu.|Ich habe ein Kleidungsstück gekauft.
叫|你叫什么名字？|Nǐ jiào shénme míngzi?|Wie heißt du?
饺子|我很喜欢吃饺子。|Wǒ hěn xǐhuan chī jiǎozi.|Ich esse sehr gern Jiaozi.
家人|我很想我的家人。|Wǒ hěn xiǎng wǒ de jiārén.|Ich vermisse meine Familie sehr.
鸡蛋|早饭我吃鸡蛋。|Zǎofàn wǒ chī jīdàn.|Zum Frühstück esse ich Eier.
姐姐|我姐姐是老师。|Wǒ jiějie shì lǎoshī.|Meine ältere Schwester ist Lehrerin.
今年|她今年二十岁。|Tā jīnnián èrshí suì.|Sie ist dieses Jahr zwanzig.
今天|今天星期几？|Jīntiān xīngqī jǐ?|Welcher Wochentag ist heute?
九|我九点上班。|Wǒ jiǔ diǎn shàngbān.|Ich fange um neun mit der Arbeit an.
觉得|你觉得怎么样？|Nǐ juéde zěnmeyàng?|Was meinst du?
开|超市八点开。|Chāoshì bā diǎn kāi.|Der Supermarkt öffnet um acht.
开车|我会开车。|Wǒ huì kāichē.|Ich kann Auto fahren.
看|你在看什么？|Nǐ zài kàn shénme?|Was schaust du dir an?
看病|我想去医院看病。|Wǒ xiǎng qù yīyuàn kànbìng.|Ich möchte im Krankenhaus zum Arzt.
看见|你看见我的手机了吗？|Nǐ kànjiàn wǒ de shǒujī le ma?|Hast du mein Handy gesehen?
课|今天没有课。|Jīntiān méiyǒu kè.|Heute ist kein Unterricht.
可以|我可以坐这儿吗？|Wǒ kěyǐ zuò zhèr ma?|Darf ich mich hierhin setzen?
口|他家有五口人。|Tā jiā yǒu wǔ kǒu rén.|Seine Familie hat fünf Personen.
块|这个十块钱。|Zhège shí kuài qián.|Das kostet zehn Yuan.
来|你什么时候来中国？|Nǐ shénme shíhou lái Zhōngguó?|Wann kommst du nach China?
老师|我的汉语老师是中国人。|Wǒ de Hànyǔ lǎoshī shì Zhōngguórén.|Meine Chinesischlehrerin ist Chinesin.
了|我买了一个苹果。|Wǒ mǎi le yí ge píngguǒ.|Ich habe einen Apfel gekauft.
冷|今天太冷了。|Jīntiān tài lěng le.|Heute ist es zu kalt.
里|水在杯子里。|Shuǐ zài bēizi lǐ.|Das Wasser ist im Glas.
两|我要两个包子。|Wǒ yào liǎng ge bāozi.|Ich hätte gern zwei Baozi.
零|今年是二零二六年。|Jīnnián shì èr líng èr liù nián.|Dieses Jahr ist 2026.
六|我们六点吃晚饭。|Wǒmen liù diǎn chī wǎnfàn.|Wir essen um sechs zu Abend.
吗|你是学生吗？|Nǐ shì xuésheng ma?|Bist du Student?
卖|这个店卖什么？|Zhège diàn mài shénme?|Was verkauft dieser Laden?
买|我想买一个手机。|Wǒ xiǎng mǎi yí ge shǒujī.|Ich möchte ein Handy kaufen.
妈妈|妈妈，我回来了！|Māma, wǒ huílai le!|Mama, ich bin wieder da!
忙|你忙吗？|Nǐ máng ma?|Hast du viel zu tun?
猫|我的猫在睡觉。|Wǒ de māo zài shuìjiào.|Meine Katze schläft.
没关系|对不起！没关系。|Duìbuqǐ! Méi guānxi.|Entschuldigung! Macht nichts.
妹妹|我妹妹很漂亮。|Wǒ mèimei hěn piàoliang.|Meine jüngere Schwester ist sehr hübsch.
没事|没事，我很好。|Méishì, wǒ hěn hǎo.|Kein Problem, mir geht's gut.
没有|我没有钱。|Wǒ méiyǒu qián.|Ich habe kein Geld.
们|同学们好！|Tóngxuémen hǎo!|Hallo, liebe Mitschüler!
面包|我想买面包。|Wǒ xiǎng mǎi miànbāo.|Ich möchte Brot kaufen.
面条儿|中午我们吃面条儿。|Zhōngwǔ wǒmen chī miàntiáor.|Mittags essen wir Nudeln.
米饭|我要米饭，不要面条儿。|Wǒ yào mǐfàn, búyào miàntiáor.|Ich möchte Reis, keine Nudeln.
明年|明年我去中国学习。|Míngnián wǒ qù Zhōngguó xuéxí.|Nächstes Jahr gehe ich zum Lernen nach China.
明天|明天你有时间吗？|Míngtiān nǐ yǒu shíjiān ma?|Hast du morgen Zeit?
名字|你的名字怎么写？|Nǐ de míngzi zěnme xiě?|Wie schreibt man deinen Namen?
那|那是我的书。|Nà shì wǒ de shū.|Das ist mein Buch.
哪|哪天你有时间？|Nǎ tiān nǐ yǒu shíjiān?|An welchem Tag hast du Zeit?
那边|出租车在那边。|Chūzūchē zài nàbiān.|Die Taxis stehen dort drüben.
哪儿|你去哪儿？|Nǐ qù nǎr?|Wohin gehst du?
那个|那个人是谁？|Nàge rén shì shéi?|Wer ist die Person dort?
哪个|你喜欢哪个？|Nǐ xǐhuan nǎge?|Welches gefällt dir?
那里|那里有很多饭店。|Nàli yǒu hěn duō fàndiàn.|Dort gibt es viele Restaurants.
哪里|请问，哪里有超市？|Qǐngwèn, nǎli yǒu chāoshì?|Entschuldigung, wo gibt es einen Supermarkt?
男|那个男的是谁？|Nàge nán de shì shéi?|Wer ist der Mann dort?
男朋友|她有男朋友吗？|Tā yǒu nánpéngyou ma?|Hat sie einen Freund?
那儿|我们在那儿吃饭吧。|Wǒmen zài nàr chī fàn ba.|Lass uns dort essen.
那些|那些东西是谁的？|Nàxiē dōngxi shì shéi de?|Wem gehören die Sachen dort?
哪些|你喜欢哪些菜？|Nǐ xǐhuan nǎxiē cài?|Welche Gerichte magst du?
呢|我很好，你呢？|Wǒ hěn hǎo, nǐ ne?|Mir geht's gut, und dir?
能|你能说慢一点儿吗？|Nǐ néng shuō màn yìdiǎnr ma?|Kannst du etwas langsamer sprechen?
你|你是哪里人？|Nǐ shì nǎli rén?|Woher kommst du?
年|我学了一年汉语。|Wǒ xué le yì nián Hànyǔ.|Ich habe ein Jahr Chinesisch gelernt.
你好|你好，请问这是什么？|Nǐ hǎo, qǐngwèn zhè shì shénme?|Hallo, darf ich fragen, was das ist?
你们|你们是同学吗？|Nǐmen shì tóngxué ma?|Seid ihr Kommilitonen?
您|您好，请坐。|Nín hǎo, qǐng zuò.|Guten Tag, bitte setzen Sie sich.
牛奶|我不喝牛奶。|Wǒ bù hē niúnǎi.|Ich trinke keine Milch.
女|那个女的是我姐姐。|Nàge nǚ de shì wǒ jiějie.|Die Frau dort ist meine ältere Schwester.
女儿|他女儿五岁。|Tā nǚ'ér wǔ suì.|Seine Tochter ist fünf.
女朋友|这是我女朋友。|Zhè shì wǒ nǚpéngyou.|Das ist meine Freundin.
女士|女士们，先生们，你们好！|Nǚshìmen, xiānshengmen, nǐmen hǎo!|Meine Damen und Herren, guten Tag!
朋友|他是我的好朋友。|Tā shì wǒ de hǎo péngyou.|Er ist ein guter Freund von mir.
便宜|能便宜一点儿吗？|Néng piányi yìdiǎnr ma?|Geht es etwas billiger?
漂亮|你的衣服真漂亮。|Nǐ de yīfu zhēn piàoliang.|Deine Kleidung ist wirklich schön.
苹果|我想买三个苹果。|Wǒ xiǎng mǎi sān ge píngguǒ.|Ich möchte drei Äpfel kaufen.
七|我七点起床。|Wǒ qī diǎn qǐchuáng.|Ich stehe um sieben auf.
前|学校前边有一个商店。|Xuéxiào qiánbian yǒu yí ge shāngdiàn.|Vor der Schule gibt es einen Laden.
钱|钱在桌子上。|Qián zài zhuōzi shang.|Das Geld liegt auf dem Tisch.
千|这个电脑三千块。|Zhège diànnǎo sānqiān kuài.|Dieser Computer kostet 3000 Yuan.
起床|你几点起床？|Nǐ jǐ diǎn qǐchuáng?|Wann stehst du auf?
请|请喝茶。|Qǐng hē chá.|Bitte trinken Sie Tee.
请问|请问，火车站在哪儿？|Qǐngwèn, huǒchēzhàn zài nǎr?|Entschuldigung, wo ist der Bahnhof?
去|我们去超市吧。|Wǒmen qù chāoshì ba.|Lass uns in den Supermarkt gehen.
去年|去年我在美国。|Qùnián wǒ zài Měiguó.|Letztes Jahr war ich in Amerika.
热|这个茶很热。|Zhège chá hěn rè.|Dieser Tee ist sehr heiß.
人|这里人很多。|Zhèli rén hěn duō.|Hier sind sehr viele Leute.
认识|你认识他吗？|Nǐ rènshi tā ma?|Kennst du ihn?
日|今天是我的生日。|Jīntiān shì wǒ de shēngrì.|Heute ist mein Geburtstag.
三|我有三个朋友在中国。|Wǒ yǒu sān ge péngyou zài Zhōngguó.|Ich habe drei Freunde in China.
上|上个星期我在北京。|Shàng ge xīngqī wǒ zài Běijīng.|Letzte Woche war ich in Peking.
上班|你几点上班？|Nǐ jǐ diǎn shàngbān?|Wann fängst du mit der Arbeit an?
商店|那个商店卖衣服。|Nàge shāngdiàn mài yīfu.|Der Laden dort verkauft Kleidung.
上课|我们八点上课。|Wǒmen bā diǎn shàngkè.|Wir haben um acht Unterricht.
上午|上午我在家。|Shàngwǔ wǒ zài jiā.|Vormittags bin ich zu Hause.
上学|孩子们七点上学。|Háizimen qī diǎn shàngxué.|Die Kinder gehen um sieben zur Schule.
少|这里人很少。|Zhèli rén hěn shǎo.|Hier sind nur wenige Leute.
谁|他是谁？|Tā shì shéi?|Wer ist er?
生病|我生病了。|Wǒ shēngbìng le.|Ich bin krank geworden.
什么|这是什么？|Zhè shì shénme?|Was ist das?
十|我们十个人。|Wǒmen shí ge rén.|Wir sind zehn Personen.
是|我是德国人。|Wǒ shì Déguórén.|Ich bin Deutscher.
事|你有什么事？|Nǐ yǒu shénme shì?|Worum geht es?
时候|你什么时候回家？|Nǐ shénme shíhou huí jiā?|Wann fährst du nach Hause?
时间|我没有时间。|Wǒ méiyǒu shíjiān.|Ich habe keine Zeit.
手机|我的手机没电了。|Wǒ de shǒujī méi diàn le.|Mein Handy-Akku ist leer.
书|这本书很好看。|Zhè běn shū hěn hǎokàn.|Dieses Buch ist sehr gut.
书店|书店在超市后边。|Shūdiàn zài chāoshì hòubian.|Die Buchhandlung ist hinter dem Supermarkt.
睡|你睡了吗？|Nǐ shuì le ma?|Schläfst du schon?
水|请给我一杯水。|Qǐng gěi wǒ yì bēi shuǐ.|Bitte ein Glas Wasser.
水果|超市有很多水果。|Chāoshì yǒu hěn duō shuǐguǒ.|Im Supermarkt gibt es viel Obst.
睡觉|我十一点睡觉。|Wǒ shíyī diǎn shuìjiào.|Ich gehe um elf schlafen.
说|他说什么？|Tā shuō shénme?|Was sagt er?
说话|请不要说话。|Qǐng búyào shuōhuà.|Bitte nicht reden.
四|我们四个人去。|Wǒmen sì ge rén qù.|Wir gehen zu viert.
岁|他今年八岁。|Tā jīnnián bā suì.|Er ist dieses Jahr acht.
他|他是我哥哥。|Tā shì wǒ gēge.|Er ist mein älterer Bruder.
它|这是我的猫，它叫小白。|Zhè shì wǒ de māo, tā jiào Xiǎobái.|Das ist meine Katze, sie heißt Xiaobai.
她|她是我的老师。|Tā shì wǒ de lǎoshī.|Sie ist meine Lehrerin.
太|太好了！|Tài hǎo le!|Super!
她们|她们是我的同学。|Tāmen shì wǒ de tóngxué.|Sie sind meine Mitschülerinnen.
它们|它们是我的猫。|Tāmen shì wǒ de māo.|Das sind meine Katzen.
他们|他们都是中国人。|Tāmen dōu shì Zhōngguórén.|Sie sind alle Chinesen.
天|你在中国住几天？|Nǐ zài Zhōngguó zhù jǐ tiān?|Wie viele Tage bleibst du in China?
天气|今天天气怎么样？|Jīntiān tiānqì zěnmeyàng?|Wie ist das Wetter heute?
听|我喜欢听歌。|Wǒ xǐhuan tīng gē.|Ich höre gern Musik.
听见|你听见了吗？|Nǐ tīngjiàn le ma?|Hast du das gehört?
同学|他是我的大学同学。|Tā shì wǒ de dàxué tóngxué.|Er ist ein Kommilitone von mir.
外|我是外国人。|Wǒ shì wàiguórén.|Ich bin Ausländer.
外边|外边很冷。|Wàibian hěn lěng.|Draußen ist es sehr kalt.
玩|孩子们在外边玩。|Háizimen zài wàibian wán.|Die Kinder spielen draußen.
晚|太晚了，我要睡觉了。|Tài wǎn le, wǒ yào shuìjiào le.|Es ist spät, ich gehe schlafen.
晚饭|晚饭吃什么？|Wǎnfàn chī shénme?|Was gibt es zum Abendessen?
晚上|今天晚上你忙吗？|Jīntiān wǎnshang nǐ máng ma?|Hast du heute Abend viel zu tun?
喂|喂，你好！|Wèi, nǐ hǎo!|Hallo? (am Telefon)
问|我可以问你一个问题吗？|Wǒ kěyǐ wèn nǐ yí ge wèntí ma?|Darf ich dich etwas fragen?
问题|没问题！|Méi wèntí!|Kein Problem!
我|我很好。|Wǒ hěn hǎo.|Mir geht's gut.
我们|我们走吧！|Wǒmen zǒu ba!|Lass uns gehen!
五|五月我回家。|Wǔ yuè wǒ huí jiā.|Im Mai fahre ich nach Hause.
午饭|我们一起吃午饭吧。|Wǒmen yìqǐ chī wǔfàn ba.|Lass uns zusammen zu Mittag essen.
下|下个星期我去中国。|Xià ge xīngqī wǒ qù Zhōngguó.|Nächste Woche fahre ich nach China.
下班|你几点下班？|Nǐ jǐ diǎn xiàbān?|Wann hast du Feierabend?
下课|下课了！|Xiàkè le!|Der Unterricht ist aus!
想|我想喝水。|Wǒ xiǎng hē shuǐ.|Ich möchte Wasser trinken.
先生|王先生在吗？|Wáng xiānsheng zài ma?|Ist Herr Wang da?
现在|现在几点？|Xiànzài jǐ diǎn?|Wie spät ist es jetzt?
小|这个杯子太小了。|Zhège bēizi tài xiǎo le.|Dieses Glas ist zu klein.
小朋友|小朋友，你好！|Xiǎopéngyǒu, nǐ hǎo!|Hallo, Kleiner!
小时|坐飞机要十个小时。|Zuò fēijī yào shí ge xiǎoshí.|Mit dem Flugzeug dauert es zehn Stunden.
小学|我妹妹在上小学。|Wǒ mèimei zài shàng xiǎoxué.|Meine jüngere Schwester geht in die Grundschule.
小学生|他是小学生。|Tā shì xiǎoxuéshēng.|Er ist Grundschüler.
下午|下午我去超市。|Xiàwǔ wǒ qù chāoshì.|Nachmittags gehe ich in den Supermarkt.
下雨|外边下雨了。|Wàibian xiàyǔ le.|Draußen regnet es.
写|这个字怎么写？|Zhège zì zěnme xiě?|Wie schreibt man dieses Zeichen?
些|我想买些水果。|Wǒ xiǎng mǎi xiē shuǐguǒ.|Ich möchte etwas Obst kaufen.
谢谢|谢谢你！|Xièxie nǐ!|Danke dir!
喜欢|你喜欢中国菜吗？|Nǐ xǐhuan Zhōngguó cài ma?|Magst du chinesisches Essen?
新|这是我的新手机。|Zhè shì wǒ de xīn shǒujī.|Das ist mein neues Handy.
星期|一个星期有七天。|Yí ge xīngqī yǒu qī tiān.|Eine Woche hat sieben Tage.
星期日|星期日我休息。|Xīngqīrì wǒ xiūxi.|Sonntags ruhe ich mich aus.
星期天|星期天你做什么？|Xīngqītiān nǐ zuò shénme?|Was machst du am Sonntag?
休息|我们休息一下吧。|Wǒmen xiūxi yíxià ba.|Lass uns kurz Pause machen.
学|我想学汉语。|Wǒ xiǎng xué Hànyǔ.|Ich möchte Chinesisch lernen.
雪|下雪了！|Xià xuě le!|Es schneit!
学生|他是我的学生。|Tā shì wǒ de xuésheng.|Er ist mein Schüler.
学习|我每天学习汉语。|Wǒ měitiān xuéxí Hànyǔ.|Ich lerne jeden Tag Chinesisch.
学校|我们的学校很大。|Wǒmen de xuéxiào hěn dà.|Unsere Schule ist sehr groß.
要|我要这个。|Wǒ yào zhège.|Ich nehme das hier.
也|我也是学生。|Wǒ yě shì xuésheng.|Ich bin auch Student.
一|我要一杯茶。|Wǒ yào yì bēi chá.|Ich hätte gern eine Tasse Tee.
一半|我吃了一半。|Wǒ chī le yíbàn.|Ich habe die Hälfte gegessen.
一点儿|我会说一点儿汉语。|Wǒ huì shuō yìdiǎnr Hànyǔ.|Ich spreche ein bisschen Chinesisch.
衣服|我想买衣服。|Wǒ xiǎng mǎi yīfu.|Ich möchte Kleidung kaufen.
医生|你要去看医生。|Nǐ yào qù kàn yīshēng.|Du musst zum Arzt gehen.
一下|请等一下。|Qǐng děng yíxià.|Bitte warten Sie kurz.
一些|我有一些问题。|Wǒ yǒu yìxiē wèntí.|Ich habe ein paar Fragen.
医院|医院在哪儿？|Yīyuàn zài nǎr?|Wo ist das Krankenhaus?
椅子|请坐这个椅子。|Qǐng zuò zhège yǐzi.|Setz dich bitte auf diesen Stuhl.
有|这儿有出租车吗？|Zhèr yǒu chūzūchē ma?|Gibt es hier Taxis?
有的|有的菜很贵。|Yǒude cài hěn guì.|Manche Gerichte sind sehr teuer.
有点儿|这个有点儿贵。|Zhège yǒudiǎnr guì.|Das ist ein bisschen teuer.
有些|有些人不喜欢猫。|Yǒuxiē rén bù xǐhuan māo.|Manche Leute mögen keine Katzen.
雨|雨很大。|Yǔ hěn dà.|Es regnet stark.
元|一共五十元。|Yígòng wǔshí yuán.|Das macht zusammen 50 Yuan.
月|我二月去中国。|Wǒ èr yuè qù Zhōngguó.|Im Februar fahre ich nach China.
在|我在家。|Wǒ zài jiā.|Ich bin zu Hause.
再|请再说一次。|Qǐng zài shuō yí cì.|Bitte sag es noch einmal.
再见|老师再见！|Lǎoshī zàijiàn!|Auf Wiedersehen, Frau Lehrerin!
早|你来得真早。|Nǐ lái de zhēn zǎo.|Du bist aber früh da.
早饭|你吃早饭了吗？|Nǐ chī zǎofàn le ma?|Hast du schon gefrühstückt?
早上|早上好！|Zǎoshang hǎo!|Guten Morgen!
怎么|去火车站怎么走？|Qù huǒchēzhàn zěnme zǒu?|Wie komme ich zum Bahnhof?
怎么样|这个怎么样？|Zhège zěnmeyàng?|Wie wäre es mit dem hier?
找|你在找什么？|Nǐ zài zhǎo shénme?|Was suchst du?
这|这是我朋友。|Zhè shì wǒ péngyou.|Das ist mein Freund.
这边|请到这边来。|Qǐng dào zhèbiān lái.|Bitte kommen Sie hier herüber.
这个|这个很好吃。|Zhège hěn hǎochī.|Das hier ist sehr lecker.
这里|这里是我的学校。|Zhèli shì wǒ de xuéxiào.|Hier ist meine Schule.
真|你真好！|Nǐ zhēn hǎo!|Du bist echt lieb!
正在|我正在吃饭。|Wǒ zhèngzài chī fàn.|Ich esse gerade.
这儿|我在这儿！|Wǒ zài zhèr!|Ich bin hier!
这些|这些都是你的吗？|Zhèxiē dōu shì nǐ de ma?|Gehört das alles dir?
只|我只有十块钱。|Wǒ zhǐ yǒu shí kuài qián.|Ich habe nur zehn Yuan.
知道|我不知道。|Wǒ bù zhīdào.|Ich weiß es nicht.
中国|我很喜欢中国。|Wǒ hěn xǐhuan Zhōngguó.|Ich mag China sehr.
中文|你会说中文吗？|Nǐ huì shuō Zhōngwén ma?|Sprichst du Chinesisch?
中午|中午我在公司吃饭。|Zhōngwǔ wǒ zài gōngsī chī fàn.|Mittags esse ich in der Firma.
中学|我哥哥在中学工作。|Wǒ gēge zài zhōngxué gōngzuò.|Mein älterer Bruder arbeitet an einer Mittelschule.
中学生|她是中学生。|Tā shì zhōngxuéshēng.|Sie ist Mittelschülerin.
住|你住在哪儿？|Nǐ zhù zài nǎr?|Wo wohnst du?
桌子|桌子上有一本书。|Zhuōzi shang yǒu yì běn shū.|Auf dem Tisch liegt ein Buch.
字|这个字我不认识。|Zhège zì wǒ bú rènshi.|Dieses Zeichen kenne ich nicht.
坐|我们坐火车去。|Wǒmen zuò huǒchē qù.|Wir fahren mit dem Zug.
做|你在做什么？|Nǐ zài zuò shénme?|Was machst du gerade?
做饭|我妈妈很会做饭。|Wǒ māma hěn huì zuòfàn.|Meine Mama kocht sehr gut.
昨天|昨天我很忙。|Zuótiān wǒ hěn máng.|Gestern hatte ich viel zu tun.
`;
const SENTENCES = SENTENCES_RAW.trim().split("\n").map(line => {
  const [word, hz, py, de] = line.split("|");
  return { word, hz, py, de };
});
