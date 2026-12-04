(() => {
    'use strict';

    // Stellar 的 data-pjax 可能在切页后再次执行本文件。
    if (typeof window.initWelcomeLocation === 'function') {
        window.initWelcomeLocation();
        return;
    }

    const API_URL = 'https://get.geojs.io/v1/ip/geo.json';
    const HOME_LNG = 121.22;
    const HOME_LAT = 31.29;

    let cachedLocation = null;
    let pendingRequest = null;
    let retryAfter = 0;

    // GeoJS 的 region 可能是 "Sichuan" 或 "Sichuan Province"。
    const provinceNames = {
        anhui: '安徽省',
        beijing: '北京市',
        chongqing: '重庆市',
        fujian: '福建省',
        gansu: '甘肃省',
        guangdong: '广东省',
        guangxi: '广西壮族自治区',
        guizhou: '贵州省',
        hainan: '海南省',
        hebei: '河北省',
        heilongjiang: '黑龙江省',
        henan: '河南省',
        hubei: '湖北省',
        hunan: '湖南省',
        'inner mongolia': '内蒙古自治区',
        'nei mongol': '内蒙古自治区',
        jiangsu: '江苏省',
        jiangxi: '江西省',
        jilin: '吉林省',
        liaoning: '辽宁省',
        ningxia: '宁夏回族自治区',
        qinghai: '青海省',
        shaanxi: '陕西省',
        shandong: '山东省',
        shanghai: '上海市',
        shanxi: '山西省',
        sichuan: '四川省',
        tianjin: '天津市',
        tibet: '西藏自治区',
        xizang: '西藏自治区',
        xinjiang: '新疆维吾尔自治区',
        yunnan: '云南省',
        zhejiang: '浙江省'
    };

    const specialRegions = {
        HK: '香港特别行政区',
        MO: '澳门特别行政区',
        TW: '台湾省'
    };

    // 包含原来有专属欢迎语的城市，以及四个直辖市。
    const cityNames = {
        beijing: '北京市',
        shanghai: '上海市',
        tianjin: '天津市',
        chongqing: '重庆市',
        nanjing: '南京市',
        suzhou: '苏州市',
        zhengzhou: '郑州市',
        nanyang: '南阳市',
        zhumadian: '驻马店市',
        kaifeng: '开封市',
        luoyang: '洛阳市'
    };

    const cityGreetings = {
        '江苏省': {
            '南京市': '刚刚去过这里旅游啦。',
            '苏州市': '上有天堂，下有苏杭。'
        },
        '河南省': {
            '郑州市': '豫州之域，天地之中。',
            '南阳市': '臣本布衣，躬耕于南阳。此南阳非彼南阳！',
            '驻马店市': '峰峰有奇石，嵖岈山的花很美哦！'.replace(
                '奇石，嵖岈山',
                '奇石，石石挟仙气。嵖岈山'
            ),
            '开封市': '刚正不阿包青天。',
            '洛阳市': '洛阳牡丹甲天下。'
        }
    };

    const provinceGreetings = {
        '北京市': '北——京——欢迎你~~~',
        '天津市': '讲段相声吧。',
        '河北省': '山势巍巍成壁垒，天下雄关。铁马金戈由此向，无限江山。',
        '山西省': '展开坐具长三尺，已占山河五百余。',
        '内蒙古自治区': '天苍苍，野茫茫，风吹草低见牛羊。',
        '辽宁省': '我想吃烤鸡架！',
        '吉林省': '状元阁就是东北烧烤之王。',
        '黑龙江省': '很喜欢哈尔滨大剧院。',
        '上海市': '众所周知，中国只有两个城市。',
        '江苏省': '散装是必须要散装的。',
        '浙江省': '东风渐绿西湖柳，雁已还人未南归。',
        '河南省': '可否带我品尝河南烩面啦？',
        '安徽省': '蚌埠住了，芜湖起飞。',
        '福建省': '井邑白云间，岩城远带山。',
        '江西省': '落霞与孤鹜齐飞，秋水共长天一色。',
        '山东省': '遥望齐州九点烟，一泓海水杯中泻。',
        '湖北省': '来碗热干面！',
        '湖南省': '74751，长沙斯塔克。',
        '广东省': '老板来两斤福建人。',
        '广西壮族自治区': '桂林山水甲天下。',
        '海南省': '朝观日出逐白浪，夕看云起收霞光。',
        '四川省': '欢迎你，老乡。',
        '贵州省': '你们那的烙锅、豆汤圆子火锅很好吃！',
        '云南省': '玉龙飞舞云缠绕，万仞冰川直耸天。',
        '西藏自治区': '要缺氧啦！',
        '陕西省': '来份臊子面加馍。',
        '甘肃省': '羌笛何须怨杨柳，春风不度玉门关。',
        '青海省': '牛肉干和老酸奶都好好吃。',
        '宁夏回族自治区': '大漠孤烟直，长河落日圆。',
        '新疆维吾尔自治区': '驼铃古道丝绸路，胡马犹闻唐汉风。',
        '台湾省': '我在这头，大陆在那头。',
        '香港特别行政区': '永定贼有残留地鬼嚎，迎击光非岁玉。',
        '澳门特别行政区': '性感荷官，在线发牌。'
    };

    const countryGreetings = {
        JP: 'よろしく，一起去看樱花吗',
        US: 'Let us live in peace!',
        GB: '想同你一起夜乘伦敦眼',
        RU: '干了这瓶伏特加！',
        FR: "C'est La Vie",
        DE: 'Die Zeit verging im Fluge.',
        AU: '一起去大堡礁吧！',
        CA: '拾起一片枫叶赠予你'
    };

    function getProvinceName(region) {
        const raw = String(region || '').trim();
        const lower = raw.toLowerCase();

        for (const [name, chineseName] of Object.entries(provinceNames)) {
            if (lower === name || lower.startsWith(name + ' ')) {
                return chineseName;
            }
        }

        return raw;
    }

    function getPlaceInfo(data) {
        const code = String(data.country_code || '').trim().toUpperCase();
        if (!/^[A-Z]{2}$/.test(code)) {
            throw new Error('GeoJS 未返回有效的国家代码');
        }

        if (code === 'CN' || specialRegions[code]) {
            const province = specialRegions[code] || getProvinceName(data.region);
            const rawCity = String(data.city || '').trim();
            const city = cityNames[rawCity.toLowerCase()] || rawCity;

            // 直辖市的省、市可能相同，只显示一次。
            const place = [...new Set([province, city].filter(Boolean))].join(' ');

            return {
                place: place || '中国',
                greeting: cityGreetings[province]?.[city]
                    || provinceGreetings[province]
                    || '带我去你的城市逛逛吧！'
            };
        }

        // 海外欢迎语按国家显示，因此 region 缺失也没有影响。
        let place = data.country || code;
        if (typeof Intl.DisplayNames === 'function') {
            const names = new Intl.DisplayNames(['zh-CN'], { type: 'region' });
            place = names.of(code) || place;
        }

        return {
            place,
            greeting: countryGreetings[code] || '带我去你的国家逛逛吧。'
        };
    }

    function getDistance(longitude, latitude) {
        // GeoJS 返回字符串；缺失的坐标不能当作 0°。
        const lng = Number.parseFloat(longitude);
        const lat = Number.parseFloat(latitude);

        if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null;
        if (Math.abs(lng) > 180 || Math.abs(lat) > 90) return null;

        const rad = Math.PI / 180;
        const dLat = (lat - HOME_LAT) * rad;
        const dLng = (lng - HOME_LNG) * rad;
        const a =
            Math.sin(dLat / 2) ** 2 +
            Math.cos(HOME_LAT * rad) *
            Math.cos(lat * rad) *
            Math.sin(dLng / 2) ** 2;

        return Math.round(6371 * 2 * Math.asin(Math.sqrt(Math.min(1, a))));
    }

    function getTimeGreeting() {
        const hour = new Date().getHours();

        if (hour < 5) return '夜深了，早点休息，少熬夜。';
        if (hour < 11) return '<span>上午好</span>，一日之计在于晨！';
        if (hour < 13) return '<span>中午好</span>，该摸鱼吃午饭了。';
        if (hour < 15) return '<span>下午好</span>，懒懒地睡个午觉吧！';
        if (hour < 16) return '<span>三点几啦</span>，一起饮茶呀！';
        if (hour < 19) return '<span>夕阳无限好！</span>';
        return '<span>晚上好</span>，夜生活嗨起来！';
    }

    async function loadLocation() {
        const response = await fetch("https://word.yantares.cn/api/geo");
        if (!response.ok) throw new Error(`定位接口返回 ${response.status}`);
        const data = await response.json();
        return {
            ...getPlaceInfo(data),
            distance: getDistance(data.longitude, data.latitude)
        };
    }

    function renderWelcome(widget, location) {
        const distanceText = location.distance === null
            ? ''
            : `您现在距离Yantares约 <span style="color:#5ea6e5">${location.distance}</span> 公里。`;

        widget.innerHTML =
            '<b><center>🎉 欢迎 🎉</center>&emsp;&emsp;欢迎来自 ' +
            '<span data-welcome-place style="color:#5ea6e5"></span> 的小伙伴，' +
            getTimeGreeting() + distanceText +
            '<span data-welcome-greeting></span></b>';

        widget.querySelector('[data-welcome-place]').textContent = location.place;
        widget.querySelector('[data-welcome-greeting]').textContent = location.greeting;
    }

    async function initWelcomeLocation() {
        const widget = document.getElementById('welcome-info');
        if (!widget) return;

        if (cachedLocation) {
            renderWelcome(widget, cachedLocation);
            return;
        }

        widget.textContent = '🎉 欢迎 🎉';
        if (Date.now() < retryAfter) return;

        // 首次加载和 PJAX 同时触发时，共用一次请求。
        if (!pendingRequest) {
            pendingRequest = loadLocation()
                .then(location => {
                    cachedLocation = location;
                })
                .catch(error => {
                    retryAfter = Date.now() + 60_000;
                    console.warn('[welcomeloc]', error.message);
                })
                .finally(() => {
                    pendingRequest = null;
                });
        }

        await pendingRequest;

        // 等待请求期间，PJAX 可能已替换侧栏。
        const currentWidget = document.getElementById('welcome-info');
        if (currentWidget && cachedLocation) {
            renderWelcome(currentWidget, cachedLocation);
        }
    }

    window.initWelcomeLocation = initWelcomeLocation;
    document.addEventListener('pjax:complete', initWelcomeLocation);

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initWelcomeLocation, { once: true });
    } else {
        initWelcomeLocation();
    }
})();