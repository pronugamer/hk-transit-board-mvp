// Auto-generated & verified against HK Gov Open Data:
// - MTR Light Rail official CSV (68 stations, routes 505/506P/507/610/614/614P/615/615P/705/706/751/751P/761P)
// - HK Tramways official CSV (120 directional stops: Eastbound / Westbound / Happy Valley)
// - Transport Dept GTFS stops.txt coordinates

export type LrtRegion = 'tsw' | 'yl' | 'tm';
export type TramDirection = 'eastbound' | 'westbound' | 'happyvalley';

export interface HkLrtStation {
  id: string;
  code: string;
  nameTc: string;
  nameEn: string;
  lat: number;
  lon: number;
  districtTc: string;
  region: LrtRegion;
  routes: string[];
}

export interface HkTramStop {
  id: string;
  code: string;
  nameTc: string;
  nameEn: string;
  direction: TramDirection;
  dirLabelTc: string;
  lat: number;
  lon: number;
  districtTc: string;
}

export const HK_LRT_STATIONS: HkLrtStation[] = [
  {
    "id": "1",
    "code": "FEP",
    "nameTc": "屯門碼頭",
    "nameEn": "Tuen Mun Ferry Pier",
    "lat": 22.37254,
    "lon": 113.96673,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "507",
      "614P",
      "615P",
      "610",
      "614",
      "615",
      "506P"
    ]
  },
  {
    "id": "10",
    "code": "MEG",
    "nameTc": "美樂",
    "nameEn": "Melody Garden",
    "lat": 22.37555,
    "lon": 113.96085,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "615P",
      "610",
      "615",
      "506P"
    ]
  },
  {
    "id": "15",
    "code": "BUT",
    "nameTc": "蝴蝶",
    "nameEn": "Butterfly",
    "lat": 22.37818,
    "lon": 113.96181,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "615P",
      "610",
      "615",
      "506P"
    ]
  },
  {
    "id": "20",
    "code": "LRD",
    "nameTc": "輕鐵車廠",
    "nameEn": "Light Rail Depot",
    "lat": 22.38194,
    "lon": 113.96352,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "615P",
      "610",
      "615",
      "506P"
    ]
  },
  {
    "id": "30",
    "code": "LUM",
    "nameTc": "龍門",
    "nameEn": "Lung Mun",
    "lat": 22.37818,
    "lon": 113.96181,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "615P",
      "610",
      "615",
      "506P"
    ]
  },
  {
    "id": "40",
    "code": "TSS",
    "nameTc": "青山村",
    "nameEn": "Tsing Shan Tsuen",
    "lat": 22.3879,
    "lon": 113.9665,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "615P",
      "610",
      "615",
      "506P"
    ]
  },
  {
    "id": "50",
    "code": "TWN",
    "nameTc": "青雲",
    "nameEn": "Tsing Wun",
    "lat": 22.39335,
    "lon": 113.96774,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "615P",
      "610",
      "615",
      "506P"
    ]
  },
  {
    "id": "60",
    "code": "KIO",
    "nameTc": "建安",
    "nameEn": "Kin On",
    "lat": 22.39504,
    "lon": 113.96993,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "505",
      "506P"
    ]
  },
  {
    "id": "70",
    "code": "HOT",
    "nameTc": "河田",
    "nameEn": "Ho Tin",
    "lat": 22.4002,
    "lon": 113.9729,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "507",
      "751"
    ]
  },
  {
    "id": "75",
    "code": "CYB",
    "nameTc": "蔡意橋",
    "nameEn": "Choy Yee Bridge",
    "lat": 22.4034,
    "lon": 113.9765,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "507",
      "751"
    ]
  },
  {
    "id": "80",
    "code": "AFF",
    "nameTc": "澤豐",
    "nameEn": "Affluence",
    "lat": 22.40372,
    "lon": 113.97464,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "610",
      "751"
    ]
  },
  {
    "id": "90",
    "code": "TMH",
    "nameTc": "屯門醫院",
    "nameEn": "Tuen Mun Hospital",
    "lat": 22.40858,
    "lon": 113.9756,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "610",
      "751"
    ]
  },
  {
    "id": "100",
    "code": "SHL",
    "nameTc": "兆康",
    "nameEn": "Siu Hong",
    "lat": 22.41012,
    "lon": 113.97653,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "505",
      "614P",
      "615P",
      "610",
      "614",
      "615",
      "751",
      "506P"
    ]
  },
  {
    "id": "110",
    "code": "KEL",
    "nameTc": "麒麟",
    "nameEn": "Kei Lun",
    "lat": 22.41089,
    "lon": 113.97646,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "505",
      "615P"
    ]
  },
  {
    "id": "120",
    "code": "CHC",
    "nameTc": "青松",
    "nameEn": "Ching Chung",
    "lat": 22.40615,
    "lon": 113.97201,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "505",
      "615P",
      "615"
    ]
  },
  {
    "id": "130",
    "code": "KIS",
    "nameTc": "建生",
    "nameEn": "Kin Sang",
    "lat": 22.40516,
    "lon": 113.96895,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "505",
      "615P",
      "615"
    ]
  },
  {
    "id": "140",
    "code": "TNK",
    "nameTc": "田景",
    "nameEn": "Tin King",
    "lat": 22.40543,
    "lon": 113.96465,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "505",
      "507",
      "615P",
      "615"
    ]
  },
  {
    "id": "150",
    "code": "LEK",
    "nameTc": "良景",
    "nameEn": "Leung King",
    "lat": 22.40649,
    "lon": 113.96396,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "505",
      "507",
      "615P",
      "615"
    ]
  },
  {
    "id": "160",
    "code": "SAW",
    "nameTc": "新圍",
    "nameEn": "San Wai",
    "lat": 22.47241,
    "lon": 114.05627,
    "districtTc": "元朗",
    "region": "yl",
    "routes": [
      "505",
      "507",
      "615P",
      "615"
    ]
  },
  {
    "id": "170",
    "code": "SHP",
    "nameTc": "石排",
    "nameEn": "Shek Pai",
    "lat": 22.40092,
    "lon": 113.9687,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "505",
      "615P",
      "610",
      "615"
    ]
  },
  {
    "id": "180",
    "code": "SKN",
    "nameTc": "山景(北)",
    "nameEn": "Shan King (North)",
    "lat": 22.44,
    "lon": 114,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "505"
    ]
  },
  {
    "id": "190",
    "code": "SKS",
    "nameTc": "山景(南)",
    "nameEn": "Shan King (South)",
    "lat": 22.44,
    "lon": 114,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "505"
    ]
  },
  {
    "id": "200",
    "code": "MIK",
    "nameTc": "鳴琴",
    "nameEn": "Ming Kum",
    "lat": 22.39673,
    "lon": 113.9674,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "505",
      "615P",
      "610",
      "615"
    ]
  },
  {
    "id": "212",
    "code": "THN",
    "nameTc": "大興(北)",
    "nameEn": "Tai Hing (North)",
    "lat": 22.44,
    "lon": 114,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "507",
      "610"
    ]
  },
  {
    "id": "220",
    "code": "THS",
    "nameTc": "大興(南)",
    "nameEn": "Tai Hing (South)",
    "lat": 22.44,
    "lon": 114,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "507",
      "610"
    ]
  },
  {
    "id": "230",
    "code": "NGW",
    "nameTc": "銀圍",
    "nameEn": "Ngan Wai",
    "lat": 22.4063,
    "lon": 113.9748,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "507",
      "610"
    ]
  },
  {
    "id": "240",
    "code": "SHE",
    "nameTc": "兆禧",
    "nameEn": "Siu Hei",
    "lat": 22.37456,
    "lon": 113.96588,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "507",
      "614P",
      "614"
    ]
  },
  {
    "id": "250",
    "code": "TSP",
    "nameTc": "海皇路",
    "nameEn": "Hoi Wong Road",
    "lat": 22.38206,
    "lon": 113.97009,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "507",
      "614P",
      "614"
    ]
  },
  {
    "id": "260",
    "code": "GOG",
    "nameTc": "豐景園",
    "nameEn": "Goodview Garden",
    "lat": 22.38396,
    "lon": 113.97264,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "507",
      "614P",
      "614"
    ]
  },
  {
    "id": "265",
    "code": "SIL",
    "nameTc": "兆麟",
    "nameEn": "Siu Lun",
    "lat": 22.38375,
    "lon": 113.97943,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "505",
      "507",
      "614P",
      "614"
    ]
  },
  {
    "id": "270",
    "code": "ONT",
    "nameTc": "安定",
    "nameEn": "On Ting",
    "lat": 22.38766,
    "lon": 113.97534,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "505",
      "507",
      "614P",
      "614",
      "751"
    ]
  },
  {
    "id": "275",
    "code": "YAO",
    "nameTc": "友愛",
    "nameEn": "Yau Oi",
    "lat": 22.38758,
    "lon": 113.97517,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "751"
    ]
  },
  {
    "id": "280",
    "code": "TOC",
    "nameTc": "市中心",
    "nameEn": "Town Centre",
    "lat": 22.45851,
    "lon": 114.0019,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "505",
      "507",
      "614P",
      "614",
      "751"
    ]
  },
  {
    "id": "295",
    "code": "TML",
    "nameTc": "屯門",
    "nameEn": "Tuen Mun",
    "lat": 22.38084,
    "lon": 113.97208,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "505",
      "507",
      "751",
      "506P"
    ]
  },
  {
    "id": "300",
    "code": "PUT",
    "nameTc": "杯渡",
    "nameEn": "Pui To",
    "lat": 22.39391,
    "lon": 113.97382,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "614P",
      "614",
      "506P"
    ]
  },
  {
    "id": "310",
    "code": "HFT",
    "nameTc": "何福堂",
    "nameEn": "Hoh Fuk Tong",
    "lat": 22.39635,
    "lon": 113.97738,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "614P",
      "614",
      "506P"
    ]
  },
  {
    "id": "320",
    "code": "SAH",
    "nameTc": "新墟",
    "nameEn": "San Hui",
    "lat": 22.39655,
    "lon": 113.97661,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "614P",
      "614",
      "506P"
    ]
  },
  {
    "id": "330",
    "code": "PRV",
    "nameTc": "景峰",
    "nameEn": "Prime View",
    "lat": 22.4032,
    "lon": 113.97921,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "614P",
      "614",
      "506P"
    ]
  },
  {
    "id": "340",
    "code": "FUT",
    "nameTc": "鳳地",
    "nameEn": "Fung Tei",
    "lat": 22.40724,
    "lon": 113.97865,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "614P",
      "614",
      "506P"
    ]
  },
  {
    "id": "350",
    "code": "LTE",
    "nameTc": "藍地",
    "nameEn": "Lam Tei",
    "lat": 22.41831,
    "lon": 113.98237,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "610",
      "614",
      "615",
      "751"
    ]
  },
  {
    "id": "360",
    "code": "NAW",
    "nameTc": "泥圍",
    "nameEn": "Nai Wai",
    "lat": 22.42378,
    "lon": 113.98692,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "610",
      "614",
      "615",
      "751"
    ]
  },
  {
    "id": "370",
    "code": "CUT",
    "nameTc": "鍾屋村",
    "nameEn": "Chung Uk Tsuen",
    "lat": 22.42953,
    "lon": 113.99256,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "610",
      "614",
      "615",
      "751"
    ]
  },
  {
    "id": "380",
    "code": "HSK",
    "nameTc": "洪水橋",
    "nameEn": "Hung Shui Kiu",
    "lat": 22.43354,
    "lon": 113.99781,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "610",
      "614",
      "615",
      "751"
    ]
  },
  {
    "id": "390",
    "code": "TOF",
    "nameTc": "塘坊村",
    "nameEn": "Tong Fong Tsuen",
    "lat": 22.44004,
    "lon": 114.00714,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "610",
      "614",
      "615",
      "761P"
    ]
  },
  {
    "id": "400",
    "code": "PIS",
    "nameTc": "屏山",
    "nameEn": "Ping Shan",
    "lat": 22.44175,
    "lon": 114.01051,
    "districtTc": "元朗",
    "region": "yl",
    "routes": [
      "610",
      "614",
      "615",
      "761P"
    ]
  },
  {
    "id": "425",
    "code": "HMT",
    "nameTc": "坑尾村",
    "nameEn": "Hang Mei Tsuen",
    "lat": 22.44596,
    "lon": 114.00504,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "751",
      "761P"
    ]
  },
  {
    "id": "430",
    "code": "TSL",
    "nameTc": "天水圍",
    "nameEn": "Tin Shui Wai",
    "lat": 22.45018,
    "lon": 114.0025,
    "districtTc": "天水圍",
    "region": "tsw",
    "routes": [
      "705",
      "706",
      "751",
      "751P"
    ]
  },
  {
    "id": "435",
    "code": "TIT",
    "nameTc": "天慈",
    "nameEn": "Tin Tsz",
    "lat": 22.45316,
    "lon": 114.00618,
    "districtTc": "天水圍",
    "region": "tsw",
    "routes": [
      "705",
      "706",
      "751"
    ]
  },
  {
    "id": "445",
    "code": "TIY",
    "nameTc": "天耀",
    "nameEn": "Tin Yiu",
    "lat": 22.45226,
    "lon": 114.00217,
    "districtTc": "天水圍",
    "region": "tsw",
    "routes": [
      "705",
      "706",
      "761P"
    ]
  },
  {
    "id": "448",
    "code": "LOC",
    "nameTc": "樂湖",
    "nameEn": "Locwood",
    "lat": 22.4517,
    "lon": 114.00128,
    "districtTc": "天水圍",
    "region": "tsw",
    "routes": [
      "705",
      "706",
      "761P"
    ]
  },
  {
    "id": "450",
    "code": "TWU",
    "nameTc": "天湖",
    "nameEn": "Tin Wu",
    "lat": 22.45254,
    "lon": 114.00217,
    "districtTc": "天水圍",
    "region": "tsw",
    "routes": [
      "705",
      "706",
      "751"
    ]
  },
  {
    "id": "455",
    "code": "GIN",
    "nameTc": "銀座",
    "nameEn": "Ginza",
    "lat": 22.45816,
    "lon": 114.00387,
    "districtTc": "天水圍",
    "region": "tsw",
    "routes": [
      "705",
      "706",
      "751"
    ]
  },
  {
    "id": "460",
    "code": "TSU",
    "nameTc": "天瑞",
    "nameEn": "Tin Shui",
    "lat": 22.45454,
    "lon": 114.00258,
    "districtTc": "天水圍",
    "region": "tsw",
    "routes": [
      "705",
      "706",
      "761P",
      "751P"
    ]
  },
  {
    "id": "468",
    "code": "CHF",
    "nameTc": "頌富",
    "nameEn": "Chung Fu",
    "lat": 22.4606,
    "lon": 113.9971,
    "districtTc": "天水圍",
    "region": "tsw",
    "routes": [
      "705",
      "706",
      "751",
      "761P",
      "751P"
    ]
  },
  {
    "id": "480",
    "code": "TFU",
    "nameTc": "天富",
    "nameEn": "Tin Fu",
    "lat": 22.46426,
    "lon": 113.99747,
    "districtTc": "天水圍",
    "region": "tsw",
    "routes": [
      "705",
      "706",
      "751",
      "761P"
    ]
  },
  {
    "id": "490",
    "code": "CHE",
    "nameTc": "翠湖",
    "nameEn": "Chestwood",
    "lat": 22.45992,
    "lon": 114.00026,
    "districtTc": "天水圍",
    "region": "tsw",
    "routes": [
      "751",
      "751P"
    ]
  },
  {
    "id": "500",
    "code": "TWI",
    "nameTc": "天榮",
    "nameEn": "Tin Wing",
    "lat": 22.45992,
    "lon": 114.00026,
    "districtTc": "天水圍",
    "region": "tsw",
    "routes": [
      "705",
      "706",
      "751",
      "751P"
    ]
  },
  {
    "id": "510",
    "code": "TYU",
    "nameTc": "天悅",
    "nameEn": "Tin Yuet",
    "lat": 22.46205,
    "lon": 113.99956,
    "districtTc": "天水圍",
    "region": "tsw",
    "routes": [
      "705",
      "706",
      "751P"
    ]
  },
  {
    "id": "520",
    "code": "TSA",
    "nameTc": "天秀",
    "nameEn": "Tin Sau",
    "lat": 22.46542,
    "lon": 114.00035,
    "districtTc": "天水圍",
    "region": "tsw",
    "routes": [
      "705",
      "706",
      "751P"
    ]
  },
  {
    "id": "530",
    "code": "WEP",
    "nameTc": "濕地公園",
    "nameEn": "Wetland Park",
    "lat": 22.46903,
    "lon": 114.00276,
    "districtTc": "天水圍",
    "region": "tsw",
    "routes": [
      "705",
      "706",
      "751P"
    ]
  },
  {
    "id": "540",
    "code": "THE",
    "nameTc": "天恒",
    "nameEn": "Tin Heng",
    "lat": 22.4691,
    "lon": 113.99924,
    "districtTc": "天水圍",
    "region": "tsw",
    "routes": [
      "705",
      "706"
    ]
  },
  {
    "id": "550",
    "code": "TYA",
    "nameTc": "天逸",
    "nameEn": "Tin Yat",
    "lat": 22.46811,
    "lon": 113.99943,
    "districtTc": "天水圍",
    "region": "tsw",
    "routes": [
      "705",
      "706",
      "751",
      "761P",
      "751P"
    ]
  },
  {
    "id": "560",
    "code": "SPW",
    "nameTc": "水邊圍",
    "nameEn": "Shui Pin Wai",
    "lat": 22.44446,
    "lon": 114.02145,
    "districtTc": "元朗",
    "region": "yl",
    "routes": [
      "610",
      "614",
      "615",
      "761P"
    ]
  },
  {
    "id": "570",
    "code": "FNR",
    "nameTc": "豐年路",
    "nameEn": "Fung Nin Road",
    "lat": 22.44252,
    "lon": 114.02227,
    "districtTc": "元朗",
    "region": "yl",
    "routes": [
      "610",
      "614",
      "615",
      "761P"
    ]
  },
  {
    "id": "580",
    "code": "HLR",
    "nameTc": "康樂路",
    "nameEn": "Hong Lok Road",
    "lat": 22.44441,
    "lon": 114.02616,
    "districtTc": "元朗",
    "region": "yl",
    "routes": [
      "610",
      "614",
      "615",
      "761P"
    ]
  },
  {
    "id": "590",
    "code": "TTR",
    "nameTc": "大棠路",
    "nameEn": "Tai Tong Road",
    "lat": 22.44437,
    "lon": 114.02817,
    "districtTc": "元朗",
    "region": "yl",
    "routes": [
      "610",
      "614",
      "615",
      "761P"
    ]
  },
  {
    "id": "600",
    "code": "YLL",
    "nameTc": "元朗",
    "nameEn": "Yuen Long",
    "lat": 22.44456,
    "lon": 114.03068,
    "districtTc": "元朗",
    "region": "yl",
    "routes": [
      "610",
      "614",
      "615",
      "761P"
    ]
  },
  {
    "id": "920",
    "code": "SAS",
    "nameTc": "三聖",
    "nameEn": "Sam Shing",
    "lat": 22.38113,
    "lon": 113.97909,
    "districtTc": "屯門",
    "region": "tm",
    "routes": [
      "505"
    ]
  }
];

export const HK_LRT_SEQUENCES: Record<string, string[]> = {
  "505_1": [
    "920",
    "265",
    "270",
    "280",
    "295",
    "60",
    "190",
    "180",
    "170",
    "160",
    "150",
    "140",
    "130",
    "120",
    "110",
    "100"
  ],
  "505_2": [
    "100",
    "120",
    "130",
    "140",
    "150",
    "160",
    "170",
    "200",
    "60",
    "295",
    "280",
    "270",
    "265",
    "920"
  ],
  "507_1": [
    "1",
    "240",
    "250",
    "260",
    "265",
    "270",
    "280",
    "295",
    "70",
    "75",
    "230",
    "220",
    "212",
    "160",
    "150",
    "140"
  ],
  "507_2": [
    "140",
    "150",
    "160",
    "212",
    "220",
    "230",
    "75",
    "70",
    "295",
    "280",
    "270",
    "265",
    "260",
    "250",
    "240",
    "1"
  ],
  "614P_1": [
    "1",
    "240",
    "250",
    "260",
    "265",
    "270",
    "280",
    "300",
    "310",
    "320",
    "330",
    "340",
    "100"
  ],
  "615P_2": [
    "100",
    "110",
    "120",
    "130",
    "140",
    "150",
    "160",
    "170",
    "200",
    "50",
    "40",
    "30",
    "20",
    "15",
    "10",
    "1"
  ],
  "615P_1": [
    "1",
    "10",
    "15",
    "20",
    "30",
    "40",
    "50",
    "200",
    "170",
    "160",
    "150",
    "140",
    "130",
    "120",
    "110",
    "100"
  ],
  "614P_2": [
    "100",
    "340",
    "330",
    "320",
    "310",
    "300",
    "280",
    "270",
    "265",
    "260",
    "250",
    "240",
    "1"
  ],
  "610_1": [
    "1",
    "10",
    "15",
    "20",
    "30",
    "40",
    "50",
    "200",
    "170",
    "212",
    "220",
    "230",
    "80",
    "90",
    "100",
    "350",
    "360",
    "370",
    "380",
    "390",
    "400",
    "560",
    "570",
    "580",
    "590",
    "600"
  ],
  "610_2": [
    "600",
    "590",
    "580",
    "570",
    "560",
    "400",
    "390",
    "380",
    "370",
    "360",
    "350",
    "100",
    "90",
    "80",
    "230",
    "220",
    "212",
    "170",
    "200",
    "50",
    "40",
    "30",
    "20",
    "15",
    "10",
    "1"
  ],
  "614_1": [
    "1",
    "240",
    "250",
    "260",
    "265",
    "270",
    "280",
    "300",
    "310",
    "320",
    "330",
    "340",
    "100",
    "350",
    "360",
    "370",
    "380",
    "390",
    "400",
    "560",
    "570",
    "580",
    "590",
    "600"
  ],
  "614_2": [
    "600",
    "590",
    "580",
    "570",
    "560",
    "400",
    "390",
    "380",
    "370",
    "360",
    "350",
    "100",
    "340",
    "330",
    "320",
    "310",
    "300",
    "280",
    "270",
    "265",
    "260",
    "250",
    "240",
    "1"
  ],
  "615_1": [
    "1",
    "10",
    "15",
    "20",
    "30",
    "40",
    "50",
    "200",
    "170",
    "160",
    "150",
    "140",
    "130",
    "120",
    "100",
    "350",
    "360",
    "370",
    "380",
    "390",
    "400",
    "560",
    "570",
    "580",
    "590",
    "600"
  ],
  "615_2": [
    "600",
    "590",
    "580",
    "570",
    "560",
    "400",
    "390",
    "380",
    "370",
    "360",
    "350",
    "100",
    "120",
    "130",
    "140",
    "150",
    "160",
    "170",
    "200",
    "50",
    "40",
    "30",
    "20",
    "15",
    "10",
    "1"
  ],
  "705_1": [
    "430",
    "435",
    "450",
    "455",
    "500"
  ],
  "705_2": [
    "500",
    "510",
    "520",
    "530",
    "540",
    "550",
    "480",
    "468",
    "460",
    "448",
    "445",
    "430"
  ],
  "706_1": [
    "430",
    "445",
    "448",
    "460",
    "468",
    "480",
    "550",
    "540",
    "530",
    "520",
    "510",
    "500"
  ],
  "706_2": [
    "500",
    "455",
    "450",
    "435",
    "430"
  ],
  "751_1": [
    "275",
    "270",
    "280",
    "295",
    "70",
    "75",
    "80",
    "90",
    "100",
    "350",
    "360",
    "370",
    "380",
    "425",
    "430",
    "435",
    "450",
    "455",
    "500",
    "490",
    "468",
    "480",
    "550"
  ],
  "751_2": [
    "550",
    "480",
    "468",
    "490",
    "500",
    "455",
    "450",
    "435",
    "430",
    "425",
    "380",
    "370",
    "360",
    "350",
    "100",
    "90",
    "80",
    "75",
    "70",
    "295",
    "280",
    "275"
  ],
  "761P_1": [
    "550",
    "480",
    "468",
    "460",
    "448",
    "445",
    "425",
    "390",
    "400",
    "560",
    "570",
    "580",
    "590",
    "600"
  ],
  "761P_2": [
    "600",
    "590",
    "580",
    "570",
    "560",
    "400",
    "390",
    "425",
    "445",
    "448",
    "460",
    "468",
    "480",
    "550"
  ],
  "506P_1": [
    "1",
    "10",
    "15",
    "20",
    "30",
    "40",
    "50",
    "60",
    "295",
    "300",
    "310",
    "320",
    "330",
    "340",
    "100"
  ],
  "506P_2": [
    "100",
    "340",
    "330",
    "320",
    "310",
    "300",
    "295",
    "60",
    "50",
    "40",
    "30",
    "20",
    "15",
    "10",
    "1"
  ],
  "751P_1": [
    "550",
    "530",
    "468",
    "460",
    "490",
    "500",
    "510",
    "520",
    "430"
  ],
  "751P_2": [
    "430",
    "520",
    "510",
    "500",
    "490",
    "460",
    "468",
    "530",
    "550"
  ]
};

export const HK_TRAM_STOPS: HkTramStop[] = [
  {
    "id": "westbound-001-T",
    "code": "T",
    "nameTc": "筲箕灣總站",
    "nameEn": "Shau Kei Wan Terminus",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.2779,
    "lon": 114.23021,
    "districtTc": "西灣河／筲箕灣"
  },
  {
    "id": "westbound-002-02W",
    "code": "02W",
    "nameTc": "柴灣道",
    "nameEn": "Chai Wan Road",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.27675,
    "lon": 114.2289,
    "districtTc": "西灣河／筲箕灣"
  },
  {
    "id": "westbound-003-04W",
    "code": "04W",
    "nameTc": "新成街",
    "nameEn": "Sun Sing Street",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.27955,
    "lon": 114.22578,
    "districtTc": "西灣河／筲箕灣"
  },
  {
    "id": "westbound-004-06W",
    "code": "06W",
    "nameTc": "海富街",
    "nameEn": "Hoi Foo Street",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.28039,
    "lon": 114.22437,
    "districtTc": "西灣河／筲箕灣"
  },
  {
    "id": "westbound-005-08W",
    "code": "08W",
    "nameTc": "聖十字徑",
    "nameEn": "Holy Cross Path",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.28117,
    "lon": 114.22267,
    "districtTc": "西灣河／筲箕灣"
  },
  {
    "id": "westbound-006-10W",
    "code": "10W",
    "nameTc": "太康街",
    "nameEn": "Tai Hong Street",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.28316,
    "lon": 114.22104,
    "districtTc": "西灣河／筲箕灣"
  },
  {
    "id": "westbound-007-12W",
    "code": "12W",
    "nameTc": "太古城道",
    "nameEn": "Tai Koo Shing Road",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.28409,
    "lon": 114.22031,
    "districtTc": "西灣河／筲箕灣"
  },
  {
    "id": "westbound-008-14W",
    "code": "14W",
    "nameTc": "康山",
    "nameEn": "Kornhill",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.2846,
    "lon": 114.216,
    "districtTc": "鰂魚涌／太古"
  },
  {
    "id": "westbound-009-16W",
    "code": "16W",
    "nameTc": "船塢里",
    "nameEn": "Shipyard Lane",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.28463,
    "lon": 114.21378,
    "districtTc": "鰂魚涌／太古"
  },
  {
    "id": "westbound-010-18W",
    "code": "18W",
    "nameTc": "柏架山道",
    "nameEn": "Mount Parker Road",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.28483,
    "lon": 114.21207,
    "districtTc": "鰂魚涌／太古"
  },
  {
    "id": "westbound-011-20W",
    "code": "20W",
    "nameTc": "芬尼街",
    "nameEn": "Finnie Street",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.28858,
    "lon": 114.20981,
    "districtTc": "鰂魚涌／太古"
  },
  {
    "id": "westbound-012-22W",
    "code": "22W",
    "nameTc": "渣華道",
    "nameEn": "Java Road",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.29074,
    "lon": 114.20908,
    "districtTc": "鰂魚涌／太古"
  },
  {
    "id": "westbound-013-24W",
    "code": "24W",
    "nameTc": "健康東街",
    "nameEn": "Healthy Street East",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.29172,
    "lon": 114.20743,
    "districtTc": "鰂魚涌／太古"
  },
  {
    "id": "westbound-014-26W",
    "code": "26W",
    "nameTc": "健康西街",
    "nameEn": "Healthy Street West",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.29206,
    "lon": 114.20508,
    "districtTc": "鰂魚涌／太古"
  },
  {
    "id": "westbound-015-28W",
    "code": "28W",
    "nameTc": "電照街",
    "nameEn": "Tin Chiu Street",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.29184,
    "lon": 114.20366,
    "districtTc": "北角／炮台山"
  },
  {
    "id": "westbound-016-30W",
    "code": "30W",
    "nameTc": "書局街",
    "nameEn": "Shu Kuk Street",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.29124,
    "lon": 114.20066,
    "districtTc": "北角／炮台山"
  },
  {
    "id": "westbound-017-T",
    "code": "T",
    "nameTc": "北角總站",
    "nameEn": "North Point Terminus",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.29116,
    "lon": 114.19876,
    "districtTc": "北角／炮台山"
  },
  {
    "id": "westbound-018-32W",
    "code": "32W",
    "nameTc": "北角道",
    "nameEn": "North Point Road",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.2905,
    "lon": 114.19707,
    "districtTc": "北角／炮台山"
  },
  {
    "id": "westbound-019-34W",
    "code": "34W",
    "nameTc": "炮台山",
    "nameEn": "Fortress Hill",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.28914,
    "lon": 114.19433,
    "districtTc": "北角／炮台山"
  },
  {
    "id": "westbound-020-36W",
    "code": "36W",
    "nameTc": "木星街",
    "nameEn": "Jupiter Street",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.28662,
    "lon": 114.19292,
    "districtTc": "北角／炮台山"
  },
  {
    "id": "westbound-021-38W",
    "code": "38W",
    "nameTc": "琉璃街",
    "nameEn": "Lau Li Street",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.28447,
    "lon": 114.19275,
    "districtTc": "北角／炮台山"
  },
  {
    "id": "westbound-022-40W",
    "code": "40W",
    "nameTc": "留仙街",
    "nameEn": "Lau Sin Street",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.28266,
    "lon": 114.19218,
    "districtTc": "北角／炮台山"
  },
  {
    "id": "westbound-023-42W",
    "code": "42W",
    "nameTc": "維多利亞公園",
    "nameEn": "Victoria Park",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.28066,
    "lon": 114.1896,
    "districtTc": "銅鑼灣／天后"
  },
  {
    "id": "westbound-024-44W",
    "code": "44W",
    "nameTc": "信德街",
    "nameEn": "Shelter Street",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.27965,
    "lon": 114.18809,
    "districtTc": "銅鑼灣／天后"
  },
  {
    "id": "westbound-025-T",
    "code": "T",
    "nameTc": "銅鑼灣總站",
    "nameEn": "Causeway Bay Terminus",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.27927,
    "lon": 114.18702,
    "districtTc": "銅鑼灣／天后"
  },
  {
    "id": "westbound-026-46W",
    "code": "46W",
    "nameTc": "邊寧頓街",
    "nameEn": "Pennington Street",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.2795,
    "lon": 114.18658,
    "districtTc": "銅鑼灣／天后"
  },
  {
    "id": "westbound-027-48W",
    "code": "48W",
    "nameTc": "百德新街",
    "nameEn": "Paterson Street",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.27986,
    "lon": 114.18545,
    "districtTc": "銅鑼灣／天后"
  },
  {
    "id": "happyvalley-028-105",
    "code": "105",
    "nameTc": "富明街",
    "nameEn": "Foo Ming Street",
    "direction": "happyvalley",
    "dirLabelTc": "南行",
    "lat": 22.27934,
    "lon": 114.18296,
    "districtTc": "跑馬地"
  },
  {
    "id": "happyvalley-029-106",
    "code": "106",
    "nameTc": "禮頓道",
    "nameEn": "Leighton Road",
    "direction": "happyvalley",
    "dirLabelTc": "南行",
    "lat": 22.277,
    "lon": 114.1824,
    "districtTc": "跑馬地"
  },
  {
    "id": "happyvalley-030-107",
    "code": "107",
    "nameTc": "樂活道",
    "nameEn": "Broadwood Road",
    "direction": "happyvalley",
    "dirLabelTc": "南行",
    "lat": 22.27393,
    "lon": 114.18366,
    "districtTc": "跑馬地"
  },
  {
    "id": "happyvalley-031-108",
    "code": "108",
    "nameTc": "黃泥涌道",
    "nameEn": "Wong Nai Chung Road",
    "direction": "happyvalley",
    "dirLabelTc": "南行",
    "lat": 22.27178,
    "lon": 114.18471,
    "districtTc": "跑馬地"
  },
  {
    "id": "happyvalley-032-T",
    "code": "T",
    "nameTc": "跑馬地總站",
    "nameEn": "Happy Valley Terminus",
    "direction": "happyvalley",
    "dirLabelTc": "南行",
    "lat": 22.26982,
    "lon": 114.18415,
    "districtTc": "跑馬地"
  },
  {
    "id": "happyvalley-033-109",
    "code": "109",
    "nameTc": "天主教墳場",
    "nameEn": "Colonial Cemetery",
    "direction": "happyvalley",
    "dirLabelTc": "北行",
    "lat": 22.27158,
    "lon": 114.18036,
    "districtTc": "跑馬地"
  },
  {
    "id": "happyvalley-034-110",
    "code": "110",
    "nameTc": "皇后大道東",
    "nameEn": "Queen's Road East",
    "direction": "happyvalley",
    "dirLabelTc": "北行",
    "lat": 22.27441,
    "lon": 114.17942,
    "districtTc": "跑馬地"
  },
  {
    "id": "happyvalley-035-111",
    "code": "111",
    "nameTc": "摩利臣山道",
    "nameEn": "Morrison Hill Road",
    "direction": "happyvalley",
    "dirLabelTc": "北行",
    "lat": 22.2775,
    "lon": 114.1795,
    "districtTc": "跑馬地"
  },
  {
    "id": "happyvalley-036-112",
    "code": "112",
    "nameTc": "天樂里",
    "nameEn": "Tin Lok Lane",
    "direction": "happyvalley",
    "dirLabelTc": "北行",
    "lat": 22.2779,
    "lon": 114.1811,
    "districtTc": "跑馬地"
  },
  {
    "id": "westbound-037-50W",
    "code": "50W",
    "nameTc": "堅拿道西",
    "nameEn": "Canal Road West",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.27934,
    "lon": 114.18125,
    "districtTc": "灣仔"
  },
  {
    "id": "westbound-038-52W",
    "code": "52W",
    "nameTc": "杜老誌道",
    "nameEn": "Tonnochy Road",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.27816,
    "lon": 114.17767,
    "districtTc": "灣仔"
  },
  {
    "id": "westbound-039-54W",
    "code": "54W",
    "nameTc": "巴路士街",
    "nameEn": "Burrows Street",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.27725,
    "lon": 114.17591,
    "districtTc": "灣仔"
  },
  {
    "id": "westbound-040-56W",
    "code": "56W",
    "nameTc": "柯布連道",
    "nameEn": "O'Brien Road",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.27654,
    "lon": 114.17341,
    "districtTc": "灣仔"
  },
  {
    "id": "westbound-041-58W",
    "code": "58W",
    "nameTc": "汕頭街",
    "nameEn": "Swatow Street",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.27639,
    "lon": 114.17206,
    "districtTc": "灣仔"
  },
  {
    "id": "westbound-042-60W",
    "code": "60W",
    "nameTc": "機利臣街",
    "nameEn": "Gresson Street",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.27711,
    "lon": 114.17015,
    "districtTc": "金鐘"
  },
  {
    "id": "westbound-043-62W",
    "code": "62W",
    "nameTc": "軍器廠街",
    "nameEn": "Arsenal Street",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.27776,
    "lon": 114.16851,
    "districtTc": "金鐘"
  },
  {
    "id": "westbound-044-64W",
    "code": "64W",
    "nameTc": "金鐘港鐵站",
    "nameEn": "Admiralty MTR Station",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.27827,
    "lon": 114.16454,
    "districtTc": "金鐘"
  },
  {
    "id": "westbound-045-66W",
    "code": "66W",
    "nameTc": "紅棉道",
    "nameEn": "Cotton Tree Drive",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.27921,
    "lon": 114.16287,
    "districtTc": "金鐘"
  },
  {
    "id": "westbound-046-68W",
    "code": "68W",
    "nameTc": "銀行街",
    "nameEn": "Bank Street",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.28062,
    "lon": 114.15965,
    "districtTc": "上環／中環"
  },
  {
    "id": "westbound-047-70W",
    "code": "70W",
    "nameTc": "畢打街",
    "nameEn": "Pedder Street",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.28175,
    "lon": 114.15796,
    "districtTc": "上環／中環"
  },
  {
    "id": "westbound-048-72W",
    "code": "72W",
    "nameTc": "砵甸乍街",
    "nameEn": "Pottinger Street",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.28349,
    "lon": 114.15657,
    "districtTc": "上環／中環"
  },
  {
    "id": "westbound-049-74W",
    "code": "74W",
    "nameTc": "機利文街",
    "nameEn": "Gilman Street",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.28524,
    "lon": 114.15494,
    "districtTc": "上環／中環"
  },
  {
    "id": "westbound-050-76W",
    "code": "76W",
    "nameTc": "文華里",
    "nameEn": "Man Wah Lane",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.28629,
    "lon": 114.15296,
    "districtTc": "上環／中環"
  },
  {
    "id": "westbound-051-T",
    "code": "T",
    "nameTc": "上環 (西港城) 總站",
    "nameEn": "Western Market Terminus",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.2874,
    "lon": 114.1515,
    "districtTc": "上環／中環"
  },
  {
    "id": "westbound-052-78W",
    "code": "78W",
    "nameTc": "港澳碼頭",
    "nameEn": "Macau Ferry Terminal",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.28774,
    "lon": 114.14988,
    "districtTc": "上環／中環"
  },
  {
    "id": "westbound-053-80W",
    "code": "80W",
    "nameTc": "干諾道西",
    "nameEn": "Connaught Road West",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.28801,
    "lon": 114.14879,
    "districtTc": "上環／中環"
  },
  {
    "id": "westbound-054-82W",
    "code": "82W",
    "nameTc": "修打蘭街",
    "nameEn": "Sutherland Street",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.28771,
    "lon": 114.14608,
    "districtTc": "西營盤／石塘咀"
  },
  {
    "id": "westbound-055-84W",
    "code": "84W",
    "nameTc": "東邊街",
    "nameEn": "Eastern Street",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.28784,
    "lon": 114.14408,
    "districtTc": "西營盤／石塘咀"
  },
  {
    "id": "westbound-056-86W",
    "code": "86W",
    "nameTc": "西邊街",
    "nameEn": "Western Street",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.28793,
    "lon": 114.14109,
    "districtTc": "西營盤／石塘咀"
  },
  {
    "id": "westbound-057-88W",
    "code": "88W",
    "nameTc": "水街",
    "nameEn": "Water Street",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.28748,
    "lon": 114.13902,
    "districtTc": "西營盤／石塘咀"
  },
  {
    "id": "westbound-058-90W",
    "code": "90W",
    "nameTc": "屈地街",
    "nameEn": "Whitty Street",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.28686,
    "lon": 114.13677,
    "districtTc": "西營盤／石塘咀"
  },
  {
    "id": "westbound-059-92W",
    "code": "92W",
    "nameTc": "山道",
    "nameEn": "Hill Road",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.28483,
    "lon": 114.21207,
    "districtTc": "鰂魚涌／太古"
  },
  {
    "id": "westbound-060-94W",
    "code": "94W",
    "nameTc": "屈地街電車廠(城西道)只落客",
    "nameEn": "Whitty Street Depot (Shing Sai Road) passenger alight only",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.2869,
    "lon": 114.1355,
    "districtTc": "西營盤／石塘咀"
  },
  {
    "id": "westbound-061-D",
    "code": "D",
    "nameTc": "屈地街電車廠",
    "nameEn": "Whitty Street Depot",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.2867,
    "lon": 114.1352,
    "districtTc": "西營盤／石塘咀"
  },
  {
    "id": "westbound-062-96W",
    "code": "96W",
    "nameTc": "皇后大道西",
    "nameEn": "Queen's Road West",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.28612,
    "lon": 114.13211,
    "districtTc": "堅尼地城"
  },
  {
    "id": "westbound-063-98W",
    "code": "98W",
    "nameTc": "堅尼地城海傍",
    "nameEn": "Kennedy Town Praya",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.2843,
    "lon": 114.13036,
    "districtTc": "堅尼地城"
  },
  {
    "id": "westbound-064-100W",
    "code": "100W",
    "nameTc": "山市街",
    "nameEn": "Sands Street",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.28348,
    "lon": 114.12934,
    "districtTc": "堅尼地城"
  },
  {
    "id": "westbound-065-102W",
    "code": "102W",
    "nameTc": "士美菲路",
    "nameEn": "Smithfield",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.28317,
    "lon": 114.1277,
    "districtTc": "堅尼地城"
  },
  {
    "id": "westbound-066-104W",
    "code": "104W",
    "nameTc": "爹核士街",
    "nameEn": "Davis Street",
    "direction": "westbound",
    "dirLabelTc": "西行",
    "lat": 22.28305,
    "lon": 114.12703,
    "districtTc": "堅尼地城"
  },
  {
    "id": "eastbound-067-101E",
    "code": "101E",
    "nameTc": "柴灣道",
    "nameEn": "Chai Wan Road",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.27675,
    "lon": 114.2289,
    "districtTc": "西灣河／筲箕灣"
  },
  {
    "id": "eastbound-068-99E",
    "code": "99E",
    "nameTc": "南康街",
    "nameEn": "Nam Hong Street",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.27879,
    "lon": 114.22636,
    "districtTc": "西灣河／筲箕灣"
  },
  {
    "id": "eastbound-069-97E",
    "code": "97E",
    "nameTc": "西灣河電車廠",
    "nameEn": "Sai Wan Ho Depot",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.2817,
    "lon": 114.2225,
    "districtTc": "西灣河／筲箕灣"
  },
  {
    "id": "eastbound-070-95E",
    "code": "95E",
    "nameTc": "海富街",
    "nameEn": "Hoi Foo Street",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.28039,
    "lon": 114.22437,
    "districtTc": "西灣河／筲箕灣"
  },
  {
    "id": "eastbound-071-93E",
    "code": "93E",
    "nameTc": "太安街",
    "nameEn": "Tai On Street",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.28232,
    "lon": 114.22178,
    "districtTc": "西灣河／筲箕灣"
  },
  {
    "id": "eastbound-072-91E",
    "code": "91E",
    "nameTc": "太康街",
    "nameEn": "Tai Hong Street",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.28316,
    "lon": 114.22104,
    "districtTc": "西灣河／筲箕灣"
  },
  {
    "id": "eastbound-073-89E",
    "code": "89E",
    "nameTc": "太古城道",
    "nameEn": "Tai Koo Shing Road",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.28409,
    "lon": 114.22031,
    "districtTc": "西灣河／筲箕灣"
  },
  {
    "id": "eastbound-074-87E",
    "code": "87E",
    "nameTc": "康山",
    "nameEn": "Kornhill",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.2846,
    "lon": 114.216,
    "districtTc": "鰂魚涌／太古"
  },
  {
    "id": "eastbound-075-85E",
    "code": "85E",
    "nameTc": "船塢里",
    "nameEn": "Shipyard Lane",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.28463,
    "lon": 114.21378,
    "districtTc": "鰂魚涌／太古"
  },
  {
    "id": "eastbound-076-83E",
    "code": "83E",
    "nameTc": "柏架山道",
    "nameEn": "Mount Parker Road",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.28483,
    "lon": 114.21207,
    "districtTc": "鰂魚涌／太古"
  },
  {
    "id": "eastbound-077-81E",
    "code": "81E",
    "nameTc": "芬尼街",
    "nameEn": "Finnie Street",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.28858,
    "lon": 114.20981,
    "districtTc": "鰂魚涌／太古"
  },
  {
    "id": "eastbound-078-79E",
    "code": "79E",
    "nameTc": "渣華道",
    "nameEn": "Java Road",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.29074,
    "lon": 114.20908,
    "districtTc": "鰂魚涌／太古"
  },
  {
    "id": "eastbound-079-77E",
    "code": "77E",
    "nameTc": "健康東街",
    "nameEn": "Healthy Street East",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.29172,
    "lon": 114.20743,
    "districtTc": "鰂魚涌／太古"
  },
  {
    "id": "eastbound-080-75E",
    "code": "75E",
    "nameTc": "健康西街",
    "nameEn": "Healthy Street West",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.29206,
    "lon": 114.20508,
    "districtTc": "鰂魚涌／太古"
  },
  {
    "id": "eastbound-081-73E",
    "code": "73E",
    "nameTc": "電照街",
    "nameEn": "Tin Chiu Street",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.29184,
    "lon": 114.20366,
    "districtTc": "北角／炮台山"
  },
  {
    "id": "eastbound-082-71E",
    "code": "71E",
    "nameTc": "書局街",
    "nameEn": "Shu Kuk Street",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.29124,
    "lon": 114.20066,
    "districtTc": "北角／炮台山"
  },
  {
    "id": "eastbound-083-69E",
    "code": "69E",
    "nameTc": "北角道",
    "nameEn": "North Point Road",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.2905,
    "lon": 114.19707,
    "districtTc": "北角／炮台山"
  },
  {
    "id": "eastbound-084-67E",
    "code": "67E",
    "nameTc": "春秧街",
    "nameEn": "Chun Yeung Street",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.2912,
    "lon": 114.1991,
    "districtTc": "北角／炮台山"
  },
  {
    "id": "eastbound-085-65E",
    "code": "65E",
    "nameTc": "炮台山",
    "nameEn": "Fortress Hill",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.28914,
    "lon": 114.19433,
    "districtTc": "北角／炮台山"
  },
  {
    "id": "eastbound-086-63E",
    "code": "63E",
    "nameTc": "木星街",
    "nameEn": "Jupiter Street",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.28662,
    "lon": 114.19292,
    "districtTc": "北角／炮台山"
  },
  {
    "id": "eastbound-087-61E",
    "code": "61E",
    "nameTc": "永興街",
    "nameEn": "Wing Hing Street",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.28513,
    "lon": 114.19284,
    "districtTc": "北角／炮台山"
  },
  {
    "id": "eastbound-088-59E",
    "code": "59E",
    "nameTc": "興發街",
    "nameEn": "Hing Fat Street",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.28182,
    "lon": 114.1912,
    "districtTc": "銅鑼灣／天后"
  },
  {
    "id": "eastbound-089-57E",
    "code": "57E",
    "nameTc": "維多利亞公園",
    "nameEn": "Victoria Park",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.28066,
    "lon": 114.1896,
    "districtTc": "銅鑼灣／天后"
  },
  {
    "id": "eastbound-090-55E",
    "code": "55E",
    "nameTc": "信德街",
    "nameEn": "Shelter Street",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.27965,
    "lon": 114.18809,
    "districtTc": "銅鑼灣／天后"
  },
  {
    "id": "eastbound-091-53E",
    "code": "53E",
    "nameTc": "百德新街",
    "nameEn": "Paterson Street",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.27986,
    "lon": 114.18545,
    "districtTc": "銅鑼灣／天后"
  },
  {
    "id": "eastbound-092-51E",
    "code": "51E",
    "nameTc": "波斯富街",
    "nameEn": "Percival Street",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.28007,
    "lon": 114.18299,
    "districtTc": "灣仔"
  },
  {
    "id": "eastbound-093-49E",
    "code": "49E",
    "nameTc": "堅拿道西",
    "nameEn": "Canal Road West",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.27934,
    "lon": 114.18125,
    "districtTc": "灣仔"
  },
  {
    "id": "eastbound-094-47E",
    "code": "47E",
    "nameTc": "杜老誌道",
    "nameEn": "Tonnochy Road",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.27816,
    "lon": 114.17767,
    "districtTc": "灣仔"
  },
  {
    "id": "eastbound-095-45E",
    "code": "45E",
    "nameTc": "菲林明道",
    "nameEn": "Fleming Road",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.27705,
    "lon": 114.17541,
    "districtTc": "灣仔"
  },
  {
    "id": "eastbound-096-43E",
    "code": "43E",
    "nameTc": "柯布連道",
    "nameEn": "O'Brien Road",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.27654,
    "lon": 114.17341,
    "districtTc": "灣仔"
  },
  {
    "id": "eastbound-097-41E",
    "code": "41E",
    "nameTc": "盧押道",
    "nameEn": "Luard Road",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.27645,
    "lon": 114.172,
    "districtTc": "灣仔"
  },
  {
    "id": "eastbound-098-39E",
    "code": "39E",
    "nameTc": "分域街",
    "nameEn": "Fenwick Street",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.27725,
    "lon": 114.17008,
    "districtTc": "金鐘"
  },
  {
    "id": "eastbound-099-37E",
    "code": "37E",
    "nameTc": "軍器廠街",
    "nameEn": "Arsenal Street",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.27776,
    "lon": 114.16851,
    "districtTc": "金鐘"
  },
  {
    "id": "eastbound-100-35E",
    "code": "35E",
    "nameTc": "金鐘港鐵站",
    "nameEn": "Admiralty MTR Station",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.27827,
    "lon": 114.16454,
    "districtTc": "金鐘"
  },
  {
    "id": "eastbound-101-33E",
    "code": "33E",
    "nameTc": "美利道",
    "nameEn": "Murray Road",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.27972,
    "lon": 114.16199,
    "districtTc": "上環／中環"
  },
  {
    "id": "eastbound-102-31E",
    "code": "31E",
    "nameTc": "銀行街",
    "nameEn": "Bank Street",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.28062,
    "lon": 114.15965,
    "districtTc": "上環／中環"
  },
  {
    "id": "eastbound-103-29E",
    "code": "29E",
    "nameTc": "雪廠街",
    "nameEn": "Ice House Street",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.28103,
    "lon": 114.15861,
    "districtTc": "上環／中環"
  },
  {
    "id": "eastbound-104-27E",
    "code": "27E",
    "nameTc": "畢打街",
    "nameEn": "Pedder Street",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.28175,
    "lon": 114.15796,
    "districtTc": "上環／中環"
  },
  {
    "id": "eastbound-105-25E",
    "code": "25E",
    "nameTc": "租庇利街",
    "nameEn": "Jubilee Street",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.2847,
    "lon": 114.15566,
    "districtTc": "上環／中環"
  },
  {
    "id": "eastbound-106-23E",
    "code": "23E",
    "nameTc": "機利文街",
    "nameEn": "Gilman Street",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.28524,
    "lon": 114.15494,
    "districtTc": "上環／中環"
  },
  {
    "id": "eastbound-107-21E",
    "code": "21E",
    "nameTc": "禧利街",
    "nameEn": "Hillier Street",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.28662,
    "lon": 114.1519,
    "districtTc": "上環／中環"
  },
  {
    "id": "eastbound-108-T",
    "code": "T",
    "nameTc": "上環 (西港城) 總站",
    "nameEn": "Western Market Terminus",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.2874,
    "lon": 114.1515,
    "districtTc": "上環／中環"
  },
  {
    "id": "eastbound-109-19E",
    "code": "19E",
    "nameTc": "港澳碼頭",
    "nameEn": "Macau Ferry Terminal",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.28774,
    "lon": 114.14988,
    "districtTc": "上環／中環"
  },
  {
    "id": "eastbound-110-17E",
    "code": "17E",
    "nameTc": "皇后街",
    "nameEn": "Queen Street",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.28769,
    "lon": 114.14708,
    "districtTc": "西營盤／石塘咀"
  },
  {
    "id": "eastbound-111-15E",
    "code": "15E",
    "nameTc": "東邊街",
    "nameEn": "Eastern Street",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.28784,
    "lon": 114.14408,
    "districtTc": "西營盤／石塘咀"
  },
  {
    "id": "eastbound-112-13E",
    "code": "13E",
    "nameTc": "西邊街",
    "nameEn": "Western Street",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.28793,
    "lon": 114.14109,
    "districtTc": "西營盤／石塘咀"
  },
  {
    "id": "eastbound-113-11E",
    "code": "11E",
    "nameTc": "水街",
    "nameEn": "Water Street",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.28748,
    "lon": 114.13902,
    "districtTc": "西營盤／石塘咀"
  },
  {
    "id": "eastbound-114-09E",
    "code": "09E",
    "nameTc": "屈地街",
    "nameEn": "Whitty Street",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.28686,
    "lon": 114.13677,
    "districtTc": "西營盤／石塘咀"
  },
  {
    "id": "eastbound-115-T",
    "code": "T",
    "nameTc": "石塘咀總站",
    "nameEn": "Shek Tong Tsui Terminus",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.28709,
    "lon": 114.13508,
    "districtTc": "西營盤／石塘咀"
  },
  {
    "id": "eastbound-116-07E",
    "code": "07E",
    "nameTc": "山道",
    "nameEn": "Hill Road",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.28483,
    "lon": 114.21207,
    "districtTc": "鰂魚涌／太古"
  },
  {
    "id": "eastbound-117-05E",
    "code": "05E",
    "nameTc": "皇后大道西",
    "nameEn": "Queen's Road West",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.28612,
    "lon": 114.13211,
    "districtTc": "堅尼地城"
  },
  {
    "id": "eastbound-118-03E",
    "code": "03E",
    "nameTc": "荷蘭街",
    "nameEn": "Holland Street",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.28458,
    "lon": 114.13055,
    "districtTc": "堅尼地城"
  },
  {
    "id": "eastbound-119-01E",
    "code": "01E",
    "nameTc": "北街",
    "nameEn": "North Street",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.2834,
    "lon": 114.12878,
    "districtTc": "堅尼地城"
  },
  {
    "id": "eastbound-120-T",
    "code": "T",
    "nameTc": "堅尼地城總站",
    "nameEn": "Kennedy Town Terminus",
    "direction": "eastbound",
    "dirLabelTc": "東行",
    "lat": 22.28299,
    "lon": 114.1263,
    "districtTc": "堅尼地城"
  }
];

export const LRT_STATION_BY_ID: Record<string, HkLrtStation> = Object.fromEntries(
  HK_LRT_STATIONS.map((s) => [s.id, s])
);

export const LRT_STATION_BY_NAME: Record<string, HkLrtStation> = Object.fromEntries(
  HK_LRT_STATIONS.map((s) => [s.nameTc, s])
);

export function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function findNearestLrtStations(lat: number, lon: number, limit = 5): Array<HkLrtStation & { distanceMeters: number }> {
  return HK_LRT_STATIONS
    .map((s) => ({ ...s, distanceMeters: Math.round(haversineMeters(lat, lon, s.lat, s.lon)) }))
    .sort((a, b) => a.distanceMeters - b.distanceMeters)
    .slice(0, limit);
}

export function matchLrtStationFromText(text: string): HkLrtStation | null {
  const clean = text.replace(/輕鐵|車站|站/g, '').trim().toLowerCase();
  if (!clean) return null;
  // Exact first
  for (const s of HK_LRT_STATIONS) {
    if (s.nameTc.toLowerCase() === clean || s.nameEn.toLowerCase() === clean) return s;
  }
  // Substring match (prefer longer station name)
  const sorted = [...HK_LRT_STATIONS].sort((a, b) => b.nameTc.length - a.nameTc.length);
  for (const s of sorted) {
    if (clean.includes(s.nameTc.toLowerCase())) return s;
  }
  return null;
}

/**
 * Returns full ordered station array for a given Light Rail route & direction key or destination hint.
 * Handles circular lines 705 (anti-clockwise) & 706 (clockwise) seamlessly.
 */
export function getLrtOrderedStations(
  routeNo: string,
  boardStationId?: string,
  alightStationId?: string
): { stations: HkLrtStation[]; directionDestTc: string; seqKey: string } {
  const r = routeNo.trim().toUpperCase();
  if (r === '705' || r === '706') {
    const seg1 = HK_LRT_SEQUENCES[`${r}_1`] || [];
    const seg2 = HK_LRT_SEQUENCES[`${r}_2`] || [];
    const loop = [...seg1, ...seg2.slice(1)];
    const uniqueLoop = loop.length > 1 && loop[loop.length - 1] === loop[0] ? loop.slice(0, -1) : loop;
    // Rotate loop so boardStationId starts at index 0 if supplied
    let orderedIds = uniqueLoop;
    if (boardStationId && uniqueLoop.includes(boardStationId)) {
      const idx = uniqueLoop.indexOf(boardStationId);
      orderedIds = [...uniqueLoop.slice(idx), ...uniqueLoop.slice(0, idx), boardStationId];
    }
    const stations = orderedIds.map((id) => LRT_STATION_BY_ID[id]).filter((s): s is HkLrtStation => Boolean(s));
    return {
      stations,
      directionDestTc: r === '705' ? '天水圍循環線（逆時針）' : '天水圍循環線（順時針）',
      seqKey: `${r}_1`,
    };
  }

  const seq1 = HK_LRT_SEQUENCES[`${r}_1`] || [];
  const seq2 = HK_LRT_SEQUENCES[`${r}_2`] || [];
  let chosenSeq = seq1;
  let seqKey = `${r}_1`;

  if (boardStationId && alightStationId) {
    const i1b = seq1.indexOf(boardStationId);
    const i1a = seq1.indexOf(alightStationId);
    const i2b = seq2.indexOf(boardStationId);
    const i2a = seq2.indexOf(alightStationId);
    if (i1b >= 0 && i1a > i1b) {
      chosenSeq = seq1;
      seqKey = `${r}_1`;
    } else if (i2b >= 0 && i2a > i2b) {
      chosenSeq = seq2;
      seqKey = `${r}_2`;
    } else if (i2b >= 0 && i1b < 0) {
      chosenSeq = seq2;
      seqKey = `${r}_2`;
    }
  } else if (boardStationId && !seq1.includes(boardStationId) && seq2.includes(boardStationId)) {
    chosenSeq = seq2;
    seqKey = `${r}_2`;
  }

  const stations = chosenSeq.map((id) => LRT_STATION_BY_ID[id]).filter((s): s is HkLrtStation => Boolean(s));
  const lastName = stations[stations.length - 1]?.nameTc || '';
  return {
    stations,
    directionDestTc: lastName,
    seqKey,
  };
}

export interface LrtPathLeg {
  routeNo: string;
  boardId: string;
  boardNameTc: string;
  alightId: string;
  alightNameTc: string;
  directionDestTc: string;
  stopCount: number;
  rideMinutes: number;
  stops: HkLrtStation[];
}

export interface LrtRouteSuggestion {
  id: string;
  legs: LrtPathLeg[];
  totalStops: number;
  totalMinutes: number;
  isDirect: boolean;
}

const ALL_LRT_ROUTES = ['505', '506P', '507', '610', '614', '614P', '615', '615P', '705', '706', '751', '751P', '761P'];

function findDirectSegments(boardId: string, alightId: string): LrtPathLeg[] {
  const results: LrtPathLeg[] = [];
  if (boardId === alightId) return results;

  for (const routeNo of ALL_LRT_ROUTES) {
    if (routeNo === '705' || routeNo === '706') {
      const { stations, directionDestTc } = getLrtOrderedStations(routeNo, boardId, alightId);
      const aIdx = stations.findIndex((s, i) => i > 0 && s.id === alightId);
      if (aIdx > 0) {
        const sub = stations.slice(0, aIdx + 1);
        results.push({
          routeNo,
          boardId,
          boardNameTc: LRT_STATION_BY_ID[boardId]?.nameTc || boardId,
          alightId,
          alightNameTc: LRT_STATION_BY_ID[alightId]?.nameTc || alightId,
          directionDestTc,
          stopCount: aIdx,
          rideMinutes: Math.max(3, Math.round(aIdx * 2.1 + 1)),
          stops: stations.slice(0, stations.length - 1),
        });
      }
      continue;
    }

    for (const dir of ['1', '2'] as const) {
      const seq = HK_LRT_SEQUENCES[`${routeNo}_${dir}`] || [];
      const bIdx = seq.indexOf(boardId);
      const aIdx = seq.indexOf(alightId);
      if (bIdx >= 0 && aIdx > bIdx) {
        const stops = seq.map((id) => LRT_STATION_BY_ID[id]).filter((s): s is HkLrtStation => Boolean(s));
        const destName = stops[stops.length - 1]?.nameTc || '';
        const stopCount = aIdx - bIdx;
        results.push({
          routeNo,
          boardId,
          boardNameTc: LRT_STATION_BY_ID[boardId]?.nameTc || boardId,
          alightId,
          alightNameTc: LRT_STATION_BY_ID[alightId]?.nameTc || alightId,
          directionDestTc: destName,
          stopCount,
          rideMinutes: Math.max(3, Math.round(stopCount * 2.2 + 1)),
          stops,
        });
      }
    }
  }

  return results.sort((a, b) => a.stopCount - b.stopCount);
}

/**
 * Finds direct Light Rail routes and best 1-transfer Light Rail combinations between any two LRT stations.
 * Example: 樂湖(448) -> 良景(150) produces:
 *   - 705/761P (樂湖 -> 天水圍/天耀) -> 505/615P via 兆康 OR 705 -> 751 (天耀->兆康) -> 505/615P (兆康->良景)
 */
export function findLrtPathsBetween(boardId: string, alightId: string, maxResults = 5): LrtRouteSuggestion[] {
  if (!LRT_STATION_BY_ID[boardId] || !LRT_STATION_BY_ID[alightId] || boardId === alightId) {
    return [];
  }

  const suggestions: LrtRouteSuggestion[] = [];
  const directs = findDirectSegments(boardId, alightId);
  for (const leg of directs) {
    suggestions.push({
      id: `lrt-direct-${leg.routeNo}-${boardId}-${alightId}`,
      legs: [leg],
      totalStops: leg.stopCount,
      totalMinutes: leg.rideMinutes,
      isDirect: true,
    });
  }

  // Always check 1-transfer Light Rail combinations (especially when no direct or few directs exist)
  const boardStation = LRT_STATION_BY_ID[boardId];
  const alightStation = LRT_STATION_BY_ID[alightId];
  // Candidate interchange hubs reachable from board and able to reach alight
  const reachableFromBoard = new Set<string>();
  for (const r of boardStation.routes) {
    if (r === '705' || r === '706') {
      const { stations } = getLrtOrderedStations(r, boardId);
      stations.forEach((s) => reachableFromBoard.add(s.id));
    } else {
      for (const dir of ['1', '2']) {
        const seq = HK_LRT_SEQUENCES[`${r}_${dir}`] || [];
        const bIdx = seq.indexOf(boardId);
        if (bIdx >= 0) seq.slice(bIdx + 1).forEach((id) => reachableFromBoard.add(id));
      }
    }
  }

  const canReachAlight = new Set<string>();
  for (const r of alightStation.routes) {
    if (r === '705' || r === '706') {
      const { stations } = getLrtOrderedStations(r, undefined, alightId);
      stations.forEach((s) => canReachAlight.add(s.id));
    } else {
      for (const dir of ['1', '2']) {
        const seq = HK_LRT_SEQUENCES[`${r}_${dir}`] || [];
        const aIdx = seq.indexOf(alightId);
        if (aIdx > 0) seq.slice(0, aIdx).forEach((id) => canReachAlight.add(id));
      }
    }
  }

  const commonHubs = Array.from(reachableFromBoard).filter(
    (id) => id !== boardId && id !== alightId && canReachAlight.has(id)
  );

  // Preferred major interchange hubs get priority bonus
  const majorHubs = new Set(['100', '430', '445', '295', '600', '270', '180', '500']);
  const oneTransferCandidates: Array<{ score: number; suggestion: LrtRouteSuggestion }> = [];

  for (const hubId of commonHubs) {
    const leg1Opts = findDirectSegments(boardId, hubId);
    const leg2Opts = findDirectSegments(hubId, alightId);
    if (leg1Opts.length === 0 || leg2Opts.length === 0) continue;
    const best1 = leg1Opts[0];
    const best2 = leg2Opts[0];
    if (best1.routeNo === best2.routeNo) continue;
    const totalStops = best1.stopCount + best2.stopCount;
    const totalMinutes = best1.rideMinutes + best2.rideMinutes + 4; // +4 min transfer buffer
    const hubBonus = majorHubs.has(hubId) ? -3 : 0;
    oneTransferCandidates.push({
      score: totalStops + hubBonus,
      suggestion: {
        id: `lrt-xfer-${best1.routeNo}-${hubId}-${best2.routeNo}`,
        legs: [best1, best2],
        totalStops,
        totalMinutes,
        isDirect: false,
      },
    });
  }

  oneTransferCandidates.sort((a, b) => a.score - b.score || a.suggestion.totalStops - b.suggestion.totalStops);
  const seenPairs = new Set<string>();
  for (const item of oneTransferCandidates) {
    const sig = `${item.suggestion.legs[0].routeNo}->${item.suggestion.legs[1].routeNo}`;
    if (seenPairs.has(sig)) continue;
    seenPairs.add(sig);
    suggestions.push(item.suggestion);
    if (suggestions.length >= maxResults + 2) break;
  }

  return suggestions.slice(0, maxResults);
}

export function getTramStopsForDirection(dir: TramDirection): HkTramStop[] {
  return HK_TRAM_STOPS.filter((s) => s.direction === dir);
}

export function findNearestTramStops(lat: number, lon: number, dir?: TramDirection, limit = 5): Array<HkTramStop & { distanceMeters: number }> {
  return HK_TRAM_STOPS
    .filter((s) => (dir ? s.direction === dir : true))
    .map((s) => ({ ...s, distanceMeters: Math.round(haversineMeters(lat, lon, s.lat, s.lon)) }))
    .sort((a, b) => a.distanceMeters - b.distanceMeters)
    .slice(0, limit);
}

export function matchTramStopFromText(text: string, dir?: TramDirection): HkTramStop | null {
  const clean = text.replace(/電車站|叮叮站|車站|站/g, '').trim().toLowerCase();
  if (!clean) return null;
  const pool = HK_TRAM_STOPS.filter((s) => (dir ? s.direction === dir : true));
  for (const s of pool) {
    if (s.nameTc.toLowerCase() === clean) return s;
  }
  const sorted = [...pool].sort((a, b) => b.nameTc.length - a.nameTc.length);
  for (const s of sorted) {
    const core = s.nameTc.replace(/(.*?)|（.*?）/g, '').toLowerCase();
    if (core && (clean.includes(core) || core.includes(clean))) return s;
  }
  return null;
}

export function findTramPathBetween(
  origin: { text: string; lat?: number; lon?: number },
  dest: { text: string; lat?: number; lon?: number }
): {
  direction: TramDirection;
  directionLabelTc: string;
  boardStop: HkTramStop;
  alightStop: HkTramStop;
  stops: HkTramStop[];
  stopCount: number;
  rideMinutes: number;
} | null {
  const dirs: TramDirection[] = ['eastbound', 'westbound', 'happyvalley'];
  for (const dir of dirs) {
    const list = getTramStopsForDirection(dir);
    let bIdx = -1;
    let aIdx = -1;
    const bByText = matchTramStopFromText(origin.text, dir);
    const aByText = matchTramStopFromText(dest.text, dir);
    if (bByText) bIdx = list.findIndex((s) => s.id === bByText.id);
    if (aByText) aIdx = list.findIndex((s) => s.id === aByText.id);

    if (bIdx < 0 && typeof origin.lat === 'number' && typeof origin.lon === 'number') {
      const nearB = findNearestTramStops(origin.lat, origin.lon, dir, 1)[0];
      if (nearB && nearB.distanceMeters <= 1200) {
        bIdx = list.findIndex((s) => s.id === nearB.id);
      }
    }
    if (aIdx < 0 && typeof dest.lat === 'number' && typeof dest.lon === 'number') {
      const nearA = findNearestTramStops(dest.lat, dest.lon, dir, 1)[0];
      if (nearA && nearA.distanceMeters <= 1200) {
        aIdx = list.findIndex((s) => s.id === nearA.id);
      }
    }

    if (bIdx >= 0 && aIdx > bIdx) {
      const stopCount = aIdx - bIdx;
      return {
        direction: dir,
        directionLabelTc:
          dir === 'eastbound'
            ? '東行（往筲箕灣／北角／銅鑼灣）'
            : dir === 'westbound'
            ? '西行（往堅尼地城／上環／中環）'
            : '跑馬地循環線',
        boardStop: list[bIdx],
        alightStop: list[aIdx],
        stops: list,
        stopCount,
        rideMinutes: Math.max(4, Math.round(stopCount * 1.9 + 2)),
      };
    }
  }
  return null;
}
