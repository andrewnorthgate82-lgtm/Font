# -*- coding: utf-8 -*-
"""
========================================================================================
سامانه هوشمند و جامع محاسبه نمرات دوره‌ای نواحی نسرا (استان اصفهان)
Comprehensive Multi-Period Evaluation & Scoring System for NASRA Districts
========================================================================================
ویژگی‌های کلیدی:
۱. معماری ماژولار و مقاوم در برابر خطاهای فایل، پسوند، یونیکد و ساختار پوشه‌ها
۲. لودر همه‌کاره اکسل (پشتیبانی از .xlsx, .xlsm, .xls باینری از طریق xlrd، و جداول HTML)
۳. موتور تشخیص فوق‌پیشرفته ۵ لایه‌ای نواحی با پشتیبانی از خطاهای نگارشی و کاراکترهای نامرئی
۴. شناسایی هوشمند ستون‌های آمار بدون تداخل با عبارات عمومی و سرفصل‌ها
۵. تجمیع دقیق عملکرد ماه‌های ارسال‌شده (تیر، مرداد، شهریور) در برابر حدانتظار کل دوره
۶. اعمال مدل اوزان مصوب: ۱۰٪ حضوری | ۳۰٪ مجازی | سرریز مازاد آموزش به خلاقانه | ۵۰٪ خلاقانه (سقف) | ۱۰٪ تولیدات
۷. خروجی اکسل استاندارد سه‌شیته با شیت اختصاصی کپی آسان و شیت کامل پایش فایل‌ها
========================================================================================
"""

import os
import sys
import re
import io
import shutil
import unicodedata
import warnings
from collections import Counter
from html.parser import HTMLParser
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

# بی‌صدا کردن هشدارهای متداول و بی‌اثر openpyxl جهت تمیز و سریع ماندن خروجی ترمینال
warnings.filterwarnings('ignore', category=UserWarning, module='openpyxl')

# تنظیم خودکار و ایمن کدگذاری خروجی ترمینال و رفع قفل کنسول ویندوز
if hasattr(sys.stdout, 'reconfigure'):
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
        sys.stderr.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass

# غیرفعال‌سازی حالت QuickEdit در ویندوز جهت جلوگیری از فریز شدن کنسول با کلیک ماوس
if sys.platform == 'win32':
    try:
        import ctypes
        kernel32 = ctypes.windll.kernel32
        hStdin = kernel32.GetStdHandle(-10)  # STD_INPUT_HANDLE
        mode = ctypes.c_ulong()
        if kernel32.GetConsoleMode(hStdin, ctypes.byref(mode)):
            # 0x0040: ENABLE_QUICK_EDIT_MODE, 0x0080: ENABLE_EXTENDED_FLAGS
            kernel32.SetConsoleMode(hStdin, (mode.value & ~0x0040) | 0x0080)
    except Exception:
        pass

# ==============================================================================
# ۱. تعاریف پایه، مشخصات ۳۲ شهرستان و اوزان ارزیابی مصوب
# ==============================================================================

# جدول تعداد حوزه‌ها / کانون‌های ۳۲ ناحیه استان اصفهان
# جدول تعداد حوزه‌ها / کانون‌های ۳۲ ناحیه استان اصفهان (۲۲۹ حوزه تابعه)
# جدول تعداد حوزه‌های ۳۲ ناحیه استان اصفهان به تفکیک برادر و خواهر (۱۲۸ برادر + ۱۰۰ خواهر = ۲۲۸ حوزه کل)
BRANCH_GENDER_MAP = {
    'آران و بیدگل': {'brother': 5, 'sister': 5, 'total': 10},
    'امام حسین(ع)': {'brother': 3, 'sister': 2, 'total': 5},
    'امام رضا(ع)': {'brother': 11, 'sister': 11, 'total': 22},
    'امام صادق(ع)': {'brother': 11, 'sister': 11, 'total': 22},
    'امام علی(ع)': {'brother': 3, 'sister': 3, 'total': 6},
    'اردستان': {'brother': 4, 'sister': 2, 'total': 6},
    'برخوار': {'brother': 3, 'sister': 2, 'total': 5},
    'بویین و میاندشت': {'brother': 1, 'sister': 1, 'total': 2},
    'تیران و کرون': {'brother': 4, 'sister': 2, 'total': 6},
    'جرقویه': {'brother': 2, 'sister': 2, 'total': 4},
    'چادگان': {'brother': 3, 'sister': 2, 'total': 5},
    'خمینی شهر': {'brother': 5, 'sister': 4, 'total': 9},
    'خوانسار': {'brother': 2, 'sister': 1, 'total': 3},
    'خور و بیابانک': {'brother': 1, 'sister': 1, 'total': 2},
    'درچه': {'brother': 2, 'sister': 2, 'total': 4},
    'دهاقان': {'brother': 2, 'sister': 1, 'total': 3},
    'سمیرم': {'brother': 4, 'sister': 3, 'total': 7},
    'شاهین شهر': {'brother': 5, 'sister': 4, 'total': 9},
    'شهرضا': {'brother': 5, 'sister': 3, 'total': 8},
    'فریدن': {'brother': 2, 'sister': 2, 'total': 4},
    'فریدون شهر': {'brother': 2, 'sister': 1, 'total': 3},
    'فلاورجان': {'brother': 6, 'sister': 5, 'total': 11},
    'کاشان': {'brother': 9, 'sister': 6, 'total': 15},
    'کوهپایه': {'brother': 2, 'sister': 2, 'total': 4},
    'گلپایگان': {'brother': 3, 'sister': 2, 'total': 5},
    'لنجان': {'brother': 8, 'sister': 4, 'total': 12},
    'مبارکه': {'brother': 5, 'sister': 3, 'total': 8},
    'نایین': {'brother': 2, 'sister': 2, 'total': 4},
    'نجف آباد': {'brother': 8, 'sister': 6, 'total': 14},
    'نطنز': {'brother': 2, 'sister': 2, 'total': 4},
    'ورزنه': {'brother': 1, 'sister': 1, 'total': 2},
    'هرند': {'brother': 2, 'sister': 2, 'total': 4}
}

BRANCH_MAP = {k: v['total'] for k, v in BRANCH_GENDER_MAP.items()}
DISTRICTS = list(BRANCH_GENDER_MAP.keys())

# اوزان جدید مصوب ارزیابی:
# بخش اول: آموزش با وزن کلی ۶۰٪ (شامل حضوری با وزن ۶۰ از آموزش = ۳۶٪ کل، و مجازی با وزن ۴۰ از آموزش = ۲۴٪ کل)
# بخش دوم: سواد رسانه خلاقانه با وزن ۱۵٪
# بخش سوم: تولید محتوا با وزن ۲۰٪
# بخش چهارم: نمره گزارشات با وزن ۵ نمره از ۱۰۰ (۵٪)
WEIGHT_TRAINING_POOL = 0.60  # ۶۰٪ سبد آموزش
WEIGHT_HOZORI = 0.36         # ۳۶٪ حضوری (۶۰٪ از آموزش)
WEIGHT_MAJAZI = 0.24         # ۲۴٪ مجازی (۴۰٪ از آموزش)
WEIGHT_KHALAGH = 0.15        # ۱۵٪ اقدامات خلاقانه (سقف ۱۰۰٪ تحقق)
WEIGHT_TOLID = 0.20          # ۲۰٪ تولیدات رسانه‌ای و محتوایی (سقف ۱۰۰٪ تحقق)
WEIGHT_REPORTS = 0.05        # ۵٪ نمره گزارشات و نظم ارسال

# ضرایب دوره‌های مختلف ارزیابی نسبت به حدانتظار ماهانه (۳۱ حضوری، ۲۱۷ مجازی، ۶۲ خلاقانه، ۳ تولیدات به ازای هر حوزه)
PERIOD_CONFIGS = {
    2: {
        'months_count': 2,
        'title': '۲ ماهه',
        'title_en': '2-Month',
        'hozori_mult': 62,     # 31 * 2
        'majazi_mult': 434,    # 217 * 2
        'khalagh_mult': 124,   # 62 * 2
        'tolid_mult': 6        # 3 * 2
    },
    3: {
        'months_count': 3,
        'title': '۳ ماهه',
        'title_en': '3-Month',
        'hozori_mult': 93,     # 31 * 3
        'majazi_mult': 651,    # 217 * 3
        'khalagh_mult': 186,   # 62 * 3
        'tolid_mult': 9        # 3 * 3
    },
    6: {
        'months_count': 6,
        'title': '۶ ماهه',
        'title_en': '6-Month',
        'hozori_mult': 186,    # 31 * 6
        'majazi_mult': 1302,   # 217 * 6
        'khalagh_mult': 372,   # 62 * 6
        'tolid_mult': 18       # 3 * 6
    }
}

# نام‌های مستعار و نگارش‌های گوناگون جهت تطبیق هوشمند (فارسی، عربی و انگلیسی)
DISTRICT_ALIASES = {
    'آران و بیدگل': ['آران وبیدگل', 'آران بیدگل', 'اران وبیدگل', 'اران بیدگل', 'اران و بیدگل', 'aran', 'bidgol', 'aran_bidgol'],
    'اردستان': ['اردستان', 'ardestan'],
    'امام حسین(ع)': ['امام حسین', 'ناحیه امام حسین', 'حسین ع', 'حسین(ع)', 'emam hossein', 'emam_hossein', 'imam hossein'],
    'امام رضا(ع)': ['امام رضا', 'ناحیه امام رضا', 'رضا ع', 'رضا(ع)', 'emam reza', 'emam_reza', 'imam reza'],
    'امام صادق(ع)': ['امام صادق', 'ناحیه امام صادق', 'صادق ع', 'صادق(ع)', 'emam sadegh', 'emam_sadegh', 'imam sadegh'],
    'امام علی(ع)': ['امام علی', 'ناحیه امام علی', 'علی ع', 'علی(ع)', 'emam ali', 'emam_ali', 'imam ali'],
    'برخوار': ['برخوار', 'دستگرد', 'دولت آباد', 'borkhar'],
    'بویین و میاندشت': ['بویین میاندشت', 'بوئین میاندشت', 'بوئین و میاندشت', 'بویین', 'بوئین', 'boein', 'miandasht'],
    'تیران و کرون': ['تیران کرون', 'تیران وکرون', 'تیران', 'tiran', 'karvan', 'tiran_karvan'],
    'جرقویه': ['جرقویه', 'نصرآباد', 'نصراباد', 'محمدآباد', 'jarghooyeh', 'jarghooye'],
    'چادگان': ['چادگان', 'chadegan'],
    'خمینی شهر': ['خمینی شهر', 'خمینیشهر', 'خمینی‌شهر', 'khomeyni shahr', 'khomeynishahr', 'khomeini'],
    'خوانسار': ['خوانسار', 'khansar'],
    'خور و بیابانک': ['خور بیابانک', 'خوروبیابانک', 'خور و بیابانک', 'خور', 'بیابانک', 'khor', 'biabanak', 'khor_biabanak'],
    'درچه': ['درچه', 'dorcheh', 'dorche'],
    'دهاقان': ['دهاقان', 'dehaghan'],
    'سمیرم': ['سمیرم', 'semirom'],
    'شاهین شهر': ['شاهین شهر', 'شاهین‌شهر', 'شاهینشهر', 'shahin shahr', 'shahinshahr'],
    'شهرضا': ['شهرضا', 'قمشه', 'shahreza'],
    'فریدن': ['فریدن', 'داران', 'fereydan', 'daran'],
    'فریدون شهر': ['فریدون شهر', 'فریدون‌شهر', 'فریدونشهر', 'fereydunshahr', 'fereydoonshahr'],
    'فلاورجان': ['فلاورجان', 'قاهدریجان', 'falavarjan'],
    'کاشان': ['کاشان', 'kashan'],
    'کوهپایه': ['کوهپایه', 'koohpayeh', 'kuhpayeh'],
    'گلپایگان': ['گلپایگان', 'گلپايگان', 'كلپايگان', 'کلپایگان', 'گوگد', 'گلشهر', 'golpayegan', 'golpaygan', 'golpaigan', 'golpaegan', 'golpaygon'],
    'لنجان': ['لنجان', 'زرین شهر', 'زرین‌شهر', 'زرینشهر', 'lenjan', 'zarrinshahr'],
    'مبارکه': ['مبارکه', 'mobarakeh', 'mobarake'],
    'نایین': ['نایین', 'نائین', 'nayin', 'naeen'],
    'نجف آباد': ['نجف آباد', 'نجف‌آباد', 'نجف‌آباد', 'نجفاباد', 'najaf abad', 'najafabad'],
    'نطنز': ['نطنز', 'بادرود', 'natanz', 'badrood'],
    'ورزنه': ['ورزنه', 'varzaneh', 'varzane'],
    'هرند': ['هرند', 'harand']
}

def safe_print(msg):
    """
    چاپ فوق‌ایمن در خروجی کنسول با پشتیبانی کامل از ویندوز و سیستم‌های مختلف
    بدون بروز خطای کدگذاری یونیکد (UnicodeEncodeError)
    """
    try:
        print(msg)
        sys.stdout.flush()
    except Exception:
        try:
            # پاکسازی کاراکترهای ناسازگار با کنسول در صورت بروز خطا
            clean_msg = str(msg).encode('utf-8', errors='replace').decode('utf-8', errors='replace')
            sys.stdout.buffer.write(clean_msg.encode('utf-8') + b'\n')
            sys.stdout.buffer.flush()
        except Exception:
            try:
                clean_msg = str(msg).encode('ascii', errors='replace').decode('ascii')
                print(clean_msg)
                sys.stdout.flush()
            except Exception:
                pass

def robust_text_norm(text):
    """
    نرمال‌سازی بنیادی رشته‌ها:
    - استانداردسازی کامل ی/ي/ى و ک/ك و ة/ه و آ/أ/إ
    - حذف نویسه‌های کشیدگی (تطویل/ـ)
    - پاکسازی تمام کاراکترهای کنترلی نامرئی و جهت‌دار ویندوز (LTR/RTL/ZWSP/BOM)
    - پاکسازی اعراب و نشانه‌های صوتی
    """
    if text is None:
        return ''
    s = unicodedata.normalize('NFKC', str(text)).strip()
    s = s.replace('ي', 'ی').replace('ى', 'ی').replace('ئ', 'ی')
    s = s.replace('ك', 'ک')
    s = s.replace('ة', 'ه').replace('ۀ', 'ه')
    s = s.replace('آ', 'ا').replace('أ', 'ا').replace('إ', 'ا').replace('ٱ', 'ا')
    s = s.replace('\u0640', '')  # حذف تطویل/کشیده
    # حذف تمام کاراکترهای نامرئی، نشانه‌های تغییر جهت یونیکد و نیم‌فاصله‌ها در فاز پایه
    s = re.sub(r'[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff\u00ad\u00a0]', '', s)
    # حذف اعراب عربی
    s = re.sub(r'[\u064b-\u065f\u0670]', '', s)
    return s

def clean_district_str(val):
    """
    پاکسازی ویژه نام شهرستان جهت استخراج هسته نام:
    - حذف کلیه پیشوندها و پسوندهای اداری، کپی‌ها، نگارش‌های پرانتزی و علائم نگارشی
    """
    if not val:
        return ''
    s = robust_text_norm(val)
    
    # حذف علائم اداری و احترامی
    s = re.sub(r'\s*\([عeE]\)|\s*\[[عeE]\]|\s*\([عeE][جjJ]\)|\s*\([رr][هh]\)', '', s)
    s = re.sub(r'علیه\s*السلام', '', s)

    prefixes = [
        'ناحیه مقاومت بسیج', 'ناحیه مقاومت', 'سپاه ناحیه', 'سپاه',
        'کانون سواد فضای مجازی', 'قرارگاه فضای مجازی', 'فضای مجازی',
        'کانون سواد رسانه', 'کانون', 'دفتر', 'ناحیه', 'شهرستان', 'بسیج',
        'گزارش عملکرد', 'گزارش ماهانه', 'گزارش دوره ای', 'گزارش دوره‌ای',
        'فرم گزارش', 'گزارش', 'کارنامه', 'عملکرد'
    ]
    for p in prefixes:
        s = s.replace(robust_text_norm(p), '')

    # حذف عبارات تکمیلی یا عبارات داخل پرانتز و کروشه مانند (کپی)، (1)، [جدید]
    s = re.sub(r'[\(\[\{].*?[\)\]\}]', '', s)
    suffixes = ['کپی', 'نسخه', 'جدید', 'نهایی', 'ویرایش', 'اصلاحیه', 'ارزیابی', 'copy', 'new', 'final', 'v2', 'v1']
    for suf in suffixes:
        s = s.replace(robust_text_norm(suf), '')

    # حذف تمام اعداد، علائم نگارشی و فاصله‌های باقیمانده
    s = re.sub(r'[\(\)\[\]\{\}\.\_\-\:\/\d\s\u200c\u00a0]+', '', s)
    return s

def clean_district_relaxed(val):
    """
    نسخه منعطف نام با یکسان‌سازی حرف گ و ک و حذف حرف ربط و
    جهت ممانعت قطعی از هرگونه عدم تطابق تایپی صفحه کلیدهای مختلف
    """
    return clean_district_str(val).replace('گ', 'ک').replace('و', '')

def match_district_name(text):
    """
    موتور فوق‌هوشمند تطبیق نام شهرستان با قابلیت اطمینان ۱۰۰٪
    """
    if not text:
        return None
    raw = str(text).strip()
    if not raw:
        return None

    # نادیده‌گرفتن برچسب‌های پوشه‌ها یا کلمات عمومی رزرو شده
    ignored = {
        'reports', 'پوشه reports', 'پوشه اصلی برنامه', 'گزارش مستقیم',
        'گزارش دوره‌ای', 'گزارش ماهانه', 'کارنامه', 'داشبورد', 'دانلود', 'font', 'downloads'
    }
    if raw.lower() in ignored or robust_text_norm(raw).lower() in ignored:
        return None

    c_raw = clean_district_str(raw)
    cr_raw = clean_district_relaxed(raw)
    s_lower = robust_text_norm(raw).lower()

    if not c_raw and not cr_raw:
        return None

    # لایه ۱: تطبیق کامل با نام‌های کانونی
    for d in DISTRICTS:
        cd = clean_district_str(d)
        if cd and cd == c_raw:
            return d

    # لایه ۲: تطبیق زیررشته نام‌های کانونی (با طول حداقل ۳ کاراکتر جهت جلوگیری از تداخل)
    for d in DISTRICTS:
        cd = clean_district_str(d)
        if cd and len(cd) >= 3 and cd in c_raw:
            return d

    # لایه ۳: تطبیق با نام‌های مستعار و متغیرهای لاتین/عربی
    for d, aliases in DISTRICT_ALIASES.items():
        for al in aliases:
            al_c = clean_district_str(al)
            if al_c and (al_c == c_raw or (len(al_c) >= 3 and al_c in c_raw)):
                return d
            al_low = robust_text_norm(al).lower()
            if len(al_low) >= 3 and (al_low == s_lower or al_low in s_lower):
                return d

    # لایه ۴: تطبیق فوق‌منعطف بدون واو ربط و با تبدیل گ به ک (حل قطعی کلپایگان / گلپایگان)
    for d in DISTRICTS:
        cdr = clean_district_relaxed(d)
        if cdr and (cdr == cr_raw or (len(cdr) >= 3 and cdr in cr_raw)):
            return d

    return None

def detect_month_from_name(text):
    """
    شناسایی دقیق ماه از روی نام پوشه یا فایل (تیر، مرداد، شهریور، 04-تیر، tir_report)
    با حفاظت دقیق در برابر تداخل نام تیر و شهرستان تیران
    """
    if not text:
        return None
    s = robust_text_norm(str(text))
    s_lower = s.lower()

    months = [
        (1, 'فروردین', ['فروردین', 'farvardin']),
        (2, 'اردیبهشت', ['اردیبهشت', 'ordibehesht']),
        (3, 'خرداد', ['خرداد', 'khordad']),
        (4, 'تیر', ['تیر', '04-تیر', '۰۴-تیر', 'تیرماه', 'tir']),
        (5, 'مرداد', ['مرداد', '05-مرداد', '۰۵-مرداد', 'مردادماه', 'mordad']),
        (6, 'شهریور', ['شهریور', '06-شهریور', '۰۶-شهریور', 'شهریورماه', 'shahrivar', 'shahrivor']),
        (7, 'مهر', ['مهر', '07-مهر', '۰۷-مهر', 'مهرماه', 'mehr']),
        (8, 'آبان', ['آبان', '08-آبان', '۰۸-آبان', 'آبانماه', 'aban']),
        (9, 'آذر', ['آذر', '09-آذر', '۰۹-آذر', 'آذرماه', 'azar']),
        (10, 'دی', ['دی', '10-دی', '۱۰-دی', 'دیماه', 'dey']),
        (11, 'بهمن', ['بهمن', '11-بهمن', '۱۱-بهمن', 'بهمنماه', 'bahman']),
        (12, 'اسفند', ['اسفند', '12-اسفند', '۱۲-اسفند', 'اسفندماه', 'esfand'])
    ]

    for m_num, m_canonical, aliases in months:
        for al in aliases:
            al_norm = robust_text_norm(al).lower()
            if al_norm in s_lower:
                # ممانعت از تشخیص نادرست تیر در کلمه تیران
                if m_canonical == 'تیر' and 'تیران' in s:
                    continue
                # ممانعت از تشخیص نادرست دی در اسامی نظیر اردستان یا دهاقان
                if m_canonical == 'دی' and al == 'دی':
                    if any(x in s for x in ['دهاقان', 'اردستان', 'جدید', 'تولید']):
                        continue
                return m_canonical

    return None

def parse_number(val):
    """
    استخراج ایمن مقادیر عددی از سلول‌های اکسل:
    - پشتیبانی از اعداد اعشاری و صحیح
    - تبدیل خودکار ارقام فارسی و عربی به ارقام انگلیسی
    - حذف نمادهای هزارگان، واحدهای نفر، مخاطب، صفحه و غیره
    - جلوگیری از تفسیر تاریخ‌ها (مانند 1405/05/15) به عنوان عدد
    """
    if val is None:
        return 0
    if isinstance(val, (int, float)):
        return int(val) if isinstance(val, int) or (isinstance(val, float) and val.is_integer()) else val

    s = robust_text_norm(str(val)).strip()
    if not s:
        return 0

    # تاریخ‌ها نباید استخراج شوند
    if re.search(r'\d{2,4}[/-]\d{1,2}[/-]\d{1,2}', s):
        return 0

    # تبدیل ارقام فارسی و عربی به انگلیسی
    p_digits = '۰۱۲۳۴۵۶۷۸۹'
    a_digits = '٠١٢٣٤٥٦٧٨٩'
    for i in range(10):
        s = s.replace(p_digits[i], str(i)).replace(a_digits[i], str(i))

    for sep in [',', '،', '٬', '٫', '\u066c', '\u066b', ' ', 'نفر', 'مخاطب', 'عدد', 'صفحه', 'بازدید', 'مورد']:
        s = s.replace(sep, '')

    match = re.search(r'\d+(\.\d+)?', s)
    if match:
        try:
            num_str = match.group()
            return float(num_str) if '.' in num_str else int(num_str)
        except Exception:
            return 0
    return 0

# ==============================================================================
# ۳. لودر همه‌کاره و منعطف اکسل (Universal Robust Excel Loader)
# ==============================================================================

class GenericCell:
    def __init__(self, value):
        self.value = value

class GenericSheet:
    def __init__(self, title, rows_data):
        self.title = title
        self._data = rows_data  # 0-indexed list of lists
        self.max_row = len(rows_data)
        self.max_column = max((len(r) for r in rows_data), default=0)

    def cell(self, row, column, value=None):
        if row < 1 or row > self.max_row or column < 1:
            return GenericCell(None)
        row_idx = row - 1
        col_idx = column - 1
        row_cells = self._data[row_idx]
        if col_idx < len(row_cells):
            return GenericCell(row_cells[col_idx])
        return GenericCell(None)

    def iter_rows(self, min_row=1, max_row=None, min_col=1, max_col=None, values_only=True):
        if max_row is None:
            max_row = self.max_row
        if max_col is None:
            max_col = self.max_column
        for r_idx in range(min_row - 1, min(max_row, self.max_row)):
            row = self._data[r_idx] if r_idx < len(self._data) else []
            yield tuple((row[c_idx] if c_idx < len(row) else None) for c_idx in range(min_col - 1, max_col))

class GenericWorkbook:
    def __init__(self, sheets_dict, default_sheet=None, title=None):
        self._sheets = sheets_dict
        self.sheetnames = list(sheets_dict.keys())
        self._active_sheet = default_sheet or (self.sheetnames[0] if self.sheetnames else None)
        class Properties:
            def __init__(self, t):
                self.title = t
        self.properties = Properties(title)

    def __getitem__(self, item):
        return self._sheets[item]

    @property
    def active(self):
        return self._sheets[self._active_sheet] if self._active_sheet else None

class HTMLTableExtractor(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tables = []
        self._cur_table = []
        self._cur_row = []
        self._cur_cell = []
        self._in_cell = False

    def handle_starttag(self, tag, attrs):
        if tag in ('td', 'th'):
            self._in_cell = True
            self._cur_cell = []
        elif tag == 'tr':
            self._cur_row = []
        elif tag == 'table':
            self._cur_table = []

    def handle_endtag(self, tag):
        if tag in ('td', 'th'):
            self._in_cell = False
            self._cur_row.append(''.join(self._cur_cell).strip())
        elif tag == 'tr':
            if self._cur_row:
                self._cur_table.append(self._cur_row)
        elif tag == 'table':
            if self._cur_table:
                self.tables.append(self._cur_table)

    def handle_data(self, data):
        if self._in_cell:
            self._cur_cell.append(data)

def repair_xlsx_bytes(file_bytes):
    try:
        import zipfile
        in_buf = io.BytesIO(file_bytes)
        out_buf = io.BytesIO()
        with zipfile.ZipFile(in_buf, 'r') as zin:
            with zipfile.ZipFile(out_buf, 'w', compression=zipfile.ZIP_DEFLATED) as zout:
                for item in zin.infolist():
                    data = zin.read(item.filename)
                    if item.filename.endswith('.xml') or item.filename.endswith('.rels'):
                        data = re.sub(b'[\x00-\x08\x0B\x0C\x0E-\x1F]', b'', data)
                    zout.writestr(item, data)
        out_buf.seek(0)
        return out_buf.getvalue()
    except Exception:
        return file_bytes

def load_workbook_robust(fpath):
    """
    بارگذاری بی‌نقص و فوق‌سریع انواع فایل‌های اکسل و خروجی‌های سیستمی:
    ۱. فایل‌های مدرن XLSX و XLSM به شیوه جریانی (Streaming read_only=True) در چند میلی‌ثانیه
    ۲. فایل‌های ZIP با پسوند .xls
    ۳. فایل‌های باینری سنتی BIFF8 (.xls) با پشتیبانی از کتابخانه xlrd
    ۴. جداول HTML ذخیره‌شده به عنوان فایل اکسل
    """
    if not os.path.exists(fpath) or os.path.getsize(fpath) == 0:
        raise ValueError("فایل خالی است یا وجود ندارد")

    with open(fpath, 'rb') as f:
        file_bytes = f.read()

    # ۱. فایل استاندارد آفیس زیپ (OpenXML / XLSX / XLSM و فایل‌های با پسوند .xls که در واقع xlsx هستند)
    if file_bytes.startswith(b'PK\x03\x04'):
        try:
            return openpyxl.load_workbook(io.BytesIO(file_bytes), data_only=True, read_only=True, keep_links=False)
        except Exception:
            try:
                repaired = repair_xlsx_bytes(file_bytes)
                return openpyxl.load_workbook(io.BytesIO(repaired), data_only=True, read_only=True, keep_links=False)
            except Exception:
                try:
                    return openpyxl.load_workbook(fpath, data_only=True, read_only=True, keep_links=False)
                except Exception:
                    return openpyxl.load_workbook(fpath, data_only=True, keep_links=False)

    # ۲. فایل باینری قدیمی مایکروسافت اکسل (.xls / BIFF8)
    if file_bytes.startswith(b'\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1'):
        try:
            import xlrd
            book = xlrd.open_workbook(file_contents=file_bytes)
            sheets_dict = {}
            for sname in book.sheet_names():
                sh = book.sheet_by_name(sname)
                rows = []
                for r in range(min(sh.nrows, 200)):
                    rows.append([sh.cell_value(r, c) for c in range(min(sh.ncols, 20))])
                sheets_dict[sname] = GenericSheet(sname, rows)
            return GenericWorkbook(sheets_dict)
        except ImportError:
            raise RuntimeError("جهت پردازش فایل باینری قدیمی .xls نصب پکیج xlrd الزامی است (یا فایل را با فرمت .xlsx ذخیره نمایید).")
        except Exception as e:
            raise RuntimeError(f"خطا در پردازش فایل .xls باینری: {e}")

    # ۳. جداول HTML نام‌گذاری شده به پسوند اکسل
    if b'<html' in file_bytes.lower() or b'<table' in file_bytes.lower():
        try:
            content = file_bytes.decode('utf-8', errors='ignore')
            parser = HTMLTableExtractor()
            parser.feed(content)
            if parser.tables:
                sheets_dict = {}
                for idx, tbl in enumerate(parser.tables, start=1):
                    s_name = f"Sheet{idx}"
                    sheets_dict[s_name] = GenericSheet(s_name, tbl)
                return GenericWorkbook(sheets_dict)
        except Exception as e:
            raise RuntimeError(f"خطا در تفسیر جدول HTML: {e}")

    # تلاش نهایی از طریق لودر پیش‌فرض
    try:
        return openpyxl.load_workbook(io.BytesIO(file_bytes), data_only=True, read_only=True, keep_links=False)
    except Exception:
        return openpyxl.load_workbook(fpath, data_only=True, keep_links=False)

# ==============================================================================
# ۴. موتور فوق‌هوشمند کشف ناحیه (District Detection Engine)
# ==============================================================================

def detect_district_from_workbook(wb, fpath, folder_label=''):
    """
    موتور ۵ لایه‌ای و همه‌جانبه شناسایی ناحیه:
    لایه ۱: نام فایل (گلپایگان.xlsx، گزارش گلپایگان، کلپایگان، گلپايگان)
    لایه ۲: نام پوشه والد و ساختار دایرکتوری (reports/تیر/گلپایگان/)
    لایه ۳: نام شیت‌های داخل ورک‌بوک
    لایه ۴: متادیتای عنوان سند
    لایه ۵: اسکن عمیق سلول‌ها با فیلتر هوشمند شیت‌های اطلاعات پایه و لیست‌های استانی
    """
    fname = os.path.basename(fpath)

    # ۱. بررسی نام فایل
    d = match_district_name(fname)
    if d:
        return d, "نام فایل"

    # ۲. بررسی برچسب پوشه و مسیر کامل والد
    if folder_label and folder_label not in ['reports', 'پوشه reports', 'پوشه اصلی برنامه']:
        for part in folder_label.replace('\\', '/').split('/'):
            d = match_district_name(part)
            if d:
                return d, f"پوشه «{part}»"

    parent_dir = os.path.basename(os.path.dirname(os.path.abspath(fpath)))
    if parent_dir and parent_dir not in ['Font', 'reports', 'Downloads']:
        d = match_district_name(parent_dir)
        if d:
            return d, f"پوشه والد «{parent_dir}»"

    # ۳. بررسی نام شیت‌های اکسل
    for sname in wb.sheetnames:
        d = match_district_name(sname)
        if d:
            return d, f"نام شیت «{sname}»"

    # ۴. بررسی متادیتای عنوان سند
    try:
        if wb.properties and wb.properties.title:
            d = match_district_name(wb.properties.title)
            if d:
                return d, "متادیتای عنوان سند"
    except Exception:
        pass

    # ۵. اسکن سلول‌های شیت‌های غیرپایه
    district_counts = Counter()
    for sname in wb.sheetnames:
        cn = robust_text_norm(sname)
        if any(w in cn for w in ['اطلاعاتپایه', 'اطلاعات پایه', 'dropdown', 'base', 'ref', 'لیست', 'پایه']):
            continue

        ws = wb[sname]
        max_r = min(ws.max_row + 1, 80)
        max_c = min(ws.max_column + 1, 20)

        found_in_sheet = set()
        sheet_hits = Counter()

        for r in range(1, max_r):
            for c in range(1, max_c):
                v = ws.cell(r, c).value
                if v is not None:
                    md = match_district_name(v)
                    if md:
                        found_in_sheet.add(md)
                        weight = 5 if r <= 8 else 1
                        sheet_hits[md] += weight

        # در صورتی که بیش از ۳ شهرستان در یک شیت باشد، شیت مرجع است و فیلتر می‌گردد
        if len(found_in_sheet) > 3:
            continue

        for dist, cnt in sheet_hits.items():
            district_counts[dist] += cnt

    if district_counts:
        best_district, count = district_counts.most_common(1)[0]
        return best_district, f"محتوای سلول‌های کاربرگ ({count} بار مشاهده)"

    return None, "عدم شناسایی"

# ==============================================================================
# ۵. موتور استخراج شاخص‌های عملکردی (Indicator Extraction Engine)
# ==============================================================================

def extract_sheet_metrics(ws):
    """
    استخراج سریع، مقیاس‌پذیر و ایمن مخاطبان و برنامه‌ها با استفاده از iter_rows
    و محدودسازی ابعاد به حداکثر ۳۰۰ سطر و ۲۰ ستون جهت ممانعت از هرگونه توقف یا کندی
    """
    if ws is None:
        return {'people_sum': 0, 'classes_count': 0}

    exact_stat_keywords = [
        'تعداد نفرات', 'تعداد بازدید', 'تعداد مخاطب', 'تعداد شرکت',
        'تعداد فراگیر', 'تعداد حاضر', 'تعداد صفحه', 'تعداد صفحات', 'تعداد نسخه'
    ]
    secondary_stat_keywords = [
        'تعداد نفرات / تعداد بازدید', 'نفرات', 'مخاطبان', 'مخاطبین',
        'تیراژ', 'فراگیران', 'شرکت کنندگان', 'بازدید', 'صفحات'
    ]
    disqualifiers = [
        'ردیف', 'تاریخ', 'نام ناحیه', 'نام سخنران', 'مدرس', 'موضوع',
        'مکان', 'بستر', 'لینک', 'نوع کلاس', 'نوع تولید', 'برگزار کننده'
    ]

    max_r = min(getattr(ws, 'max_row', 100) or 100, 300)
    max_c = min(getattr(ws, 'max_column', 20) or 20, 20)

    try:
        rows = list(ws.iter_rows(min_row=1, max_row=max_r, min_col=1, max_col=max_c, values_only=True))
    except Exception:
        rows = []
        for r in range(1, max_r + 1):
            rows.append([ws.cell(r, c).value for c in range(1, max_c + 1)])

    if not rows:
        return {'people_sum': 0, 'classes_count': 0}

    target_col = None  # 1-based index
    header_row_idx = 0  # 0-based index

    # جستجوی هدر در ۶ ردیف ابتدایی
    for r_idx in range(min(len(rows), 6)):
        row = rows[r_idx]
        for c_idx, val in enumerate(row):
            h_norm = robust_text_norm(str(val or ''))
            if any(dq in h_norm for dq in disqualifiers):
                continue
            if any(k in h_norm for k in exact_stat_keywords):
                target_col = c_idx + 1
                header_row_idx = r_idx
                break
        if target_col:
            break

    if target_col is None:
        for r_idx in range(min(len(rows), 6)):
            row = rows[r_idx]
            for c_idx, val in enumerate(row):
                h_norm = robust_text_norm(str(val or ''))
                if any(dq in h_norm for dq in disqualifiers):
                    continue
                if any(k in h_norm for k in secondary_stat_keywords):
                    target_col = c_idx + 1
                    header_row_idx = r_idx
                    break
            if target_col:
                break

    total_people = 0
    active_classes = 0
    detail_rows_found = False
    consecutive_empty = 0

    for r_idx in range(header_row_idx + 1, len(rows)):
        row = rows[r_idx]
        has_content = any(v is not None and str(v).strip() != '' for v in row[1:])
        if not has_content and row[0] is not None and len(str(row[0]).strip()) > 3:
            has_content = True

        if not has_content:
            consecutive_empty += 1
            if consecutive_empty >= 8:
                break
            continue

        consecutive_empty = 0

        # بررسی سطر خلاصه / جمع کل
        first_few = ' '.join(str(v or '') for v in row[:4])
        if any(w in first_few for w in ['جمع کل', 'مجموع', 'جمع:', 'total', 'sum']):
            if not detail_rows_found and target_col and target_col <= len(row):
                p_num = parse_number(row[target_col - 1])
                if p_num > 0:
                    total_people = p_num
                    active_classes = max(1, active_classes)
            continue

        active_classes += 1
        detail_rows_found = True

        if target_col and target_col <= len(row):
            p_num = parse_number(row[target_col - 1])
            total_people += p_num
        else:
            for c_idx in range(1, len(row)):
                p_num = parse_number(row[c_idx])
                if p_num > 0 and p_num != (r_idx + 1):
                    total_people += p_num
                    break

    return {
        'people_sum': int(total_people),
        'classes_count': active_classes
    }

def extract_workbook_indicators(wb):
    """
    استخراج ۴ شاخص عملکردی اصلی از تمام کاربرگ‌های ورک‌بوک
    """
    ws_hoz = None
    ws_tav = None
    ws_maj = None
    ws_kha = None
    ws_tol = None

    for sname in wb.sheetnames:
        cn = robust_text_norm(sname)
        if 'حضوری' in cn or 'کارگاه' in cn or 'کلاس' in cn or 'همایش' in cn:
            ws_hoz = wb[sname]
        elif 'توانمند' in cn or 'گردان' in cn:
            ws_tav = wb[sname]
        elif 'مجازی' in cn or 'لایو' in cn or 'آنلاین' in cn or 'وبینار' in cn:
            ws_maj = wb[sname]
        elif 'خلاق' in cn or 'پویش' in cn or 'مسابقه' in cn or 'ابتکار' in cn:
            ws_kha = wb[sname]
        elif 'تولید' in cn or 'رسانه' in cn or 'محتوا' in cn or 'کلیپ' in cn or 'پوستر' in cn:
            ws_tol = wb[sname]

    if any([ws_hoz, ws_tav, ws_maj, ws_kha, ws_tol]):
        m_hoz = extract_sheet_metrics(ws_hoz)
        m_tav = extract_sheet_metrics(ws_tav)
        m_maj = extract_sheet_metrics(ws_maj)
        m_kha = extract_sheet_metrics(ws_kha)
        m_tol = extract_sheet_metrics(ws_tol)

        # آموزش حضوری شامل آموزش‌های حضوری عمومی + توانمندسازی گردان است
        hoz_val = m_hoz['people_sum'] + m_tav['people_sum']
        if hoz_val == 0:
            hoz_val = m_hoz['classes_count'] + m_tav['classes_count']

        maj_val = m_maj['people_sum'] if m_maj['people_sum'] > 0 else m_maj['classes_count']
        kha_val = m_kha['people_sum'] if m_kha['people_sum'] > 0 else m_kha['classes_count']
        tol_val = m_tol['people_sum'] if m_tol['people_sum'] > 0 else m_tol['classes_count']

        return hoz_val, maj_val, kha_val, tol_val

    # حالت پشتیبان برای فایل‌های تک‌کاربرگ یا خلاصه‌شده با استفاده ایمن از iter_rows
    ws = wb.active
    hoz_val, maj_val, kha_val, tol_val = 0, 0, 0, 0
    max_c = min(getattr(ws, 'max_column', 20) or 20, 20)
    max_r = min(getattr(ws, 'max_row', 100) or 100, 200)

    try:
        rows = list(ws.iter_rows(min_row=1, max_row=max_r, min_col=1, max_col=max_c, values_only=True))
    except Exception:
        rows = []
        for r in range(1, max_r + 1):
            rows.append([ws.cell(r, c).value for c in range(1, max_c + 1)])

    consecutive_empty = 0
    for r_idx, row in enumerate(rows):
        row_text = ' '.join(str(v or '') for v in row)
        if not row_text.strip():
            consecutive_empty += 1
            if consecutive_empty >= 8:
                break
            continue
        consecutive_empty = 0

        row_val = 0
        for val in reversed(row):
            p_num = parse_number(val)
            if p_num > 0 and p_num != (r_idx + 1):
                row_val = p_num
                break

        row_norm = robust_text_norm(row_text)
        if 'حضوری' in row_norm or 'توانمند' in row_norm or 'کارگاه' in row_norm:
            hoz_val += row_val
        elif 'مجازی' in row_norm or 'لایو' in row_norm or 'وبینار' in row_norm or 'آنلاین' in row_norm:
            maj_val += row_val
        elif 'خلاق' in row_norm or 'مسابقه' in row_norm or 'پویش' in row_norm:
            kha_val += row_val
        elif 'تولید' in row_norm or 'رسانه' in row_norm or 'کلیپ' in row_norm:
            tol_val += row_val

    return hoz_val, maj_val, kha_val, tol_val

def scan_reports_directory(reports_dir='reports'):
    """
    اسکن جامع و مقاوم فایل‌های اکسل در تمام مسیرها:
    - بررسی همزمان مسیر استقرار فایل اسکریپت (__file__) و مسیر جاری سیستم (cwd)
    - اسکن ساختارهای متنوع پوشه‌ها (پوشه ماهانه، پوشه شهرستانی، پوشه تودرتو)
    - پوشش پسوندهای متداول اکسل (.xlsx, .xlsm, .xls)
    - پالایش فایل‌های موقت، پشتیبان و مسترهای برنامه
    """
    script_dir = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
    cwd = os.getcwd()

    candidate_roots = []
    
    # پوشه reports در کنار اسکریپت و در مسیر جاری
    r_script = os.path.join(script_dir, reports_dir)
    if os.path.exists(r_script):
        candidate_roots.append((r_script, True))
    
    if cwd != script_dir:
        r_cwd = os.path.join(cwd, reports_dir)
        if os.path.exists(r_cwd):
            candidate_roots.append((r_cwd, True))

    # پوشه اسکریپت و پوشه جاری به منظور اسکن پوشه‌های ماهانه احتمالی مستقر در کنار برنامه
    candidate_roots.append((script_dir, False))
    if cwd != script_dir:
        candidate_roots.append((cwd, False))

    excluded_files = {
        'نمرات_نهایی_نواحی.xlsx', 'final_scores.xlsx',
        'تهیه کارنامه نواحی.xlsx', 'تهیه کارنامه ۳ ماهه نواحی.xlsx',
        'master_monitoring.xlsx', 'monthly_scorecard.xlsx',
        'گزارش شهریور ماه 1405 ناحیه.xlsx',
        'نمرات_عملکرد_۲ماهه.xlsx', 'نمرات_عملکرد_۳ماهه.xlsx', 'نمرات_عملکرد_۶ماهه.xlsx'
    }

    files_list = []
    seen_paths = set()

    for root_dir, is_reports_folder in candidate_roots:
        if not os.path.exists(root_dir):
            continue

        if is_reports_folder:
            for root, dirs, files in os.walk(root_dir):
                for f in sorted(files):
                    f_lower = f.lower()
                    if f_lower.endswith(('.xlsx', '.xlsm', '.xls')) and not f.startswith('~$') and f not in excluded_files:
                        full_p = os.path.abspath(os.path.join(root, f))
                        if full_p not in seen_paths:
                            seen_paths.add(full_p)
                            rel_dir = os.path.relpath(root, root_dir)
                            folder_label = '' if rel_dir == '.' else rel_dir
                            files_list.append((full_p, folder_label, f))
        else:
            # اسکن پوشه‌های فصلی یا شهرستانی در سطح ریشه
            month_keywords = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند']
            for entry in sorted(os.listdir(root_dir)):
                entry_path = os.path.join(root_dir, entry)
                if os.path.isdir(entry_path) and not entry.startswith('.') and entry != reports_dir and entry != 'output_cards_3months':
                    entry_norm = robust_text_norm(entry)
                    if any(m in entry_norm for m in month_keywords) or match_district_name(entry):
                        for root, dirs, files in os.walk(entry_path):
                            for f in sorted(files):
                                f_lower = f.lower()
                                if f_lower.endswith(('.xlsx', '.xlsm', '.xls')) and not f.startswith('~$') and f not in excluded_files:
                                    full_p = os.path.abspath(os.path.join(root, f))
                                    if full_p not in seen_paths:
                                        seen_paths.add(full_p)
                                        files_list.append((full_p, entry, f))
                elif os.path.isfile(entry_path):
                    f_lower = entry.lower()
                    if f_lower.endswith(('.xlsx', '.xlsm', '.xls')) and not entry.startswith('~$') and entry not in excluded_files and not entry.startswith('کارنامه_'):
                        full_p = os.path.abspath(entry_path)
                        if full_p not in seen_paths:
                            seen_paths.add(full_p)
                            files_list.append((full_p, 'پوشه اصلی برنامه', entry))

    detected_subdirs = sorted(list({flabel for _, flabel, _ in files_list if flabel and flabel != 'پوشه اصلی برنامه'}))

    safe_print(f"🔍 گزارش جستجوی فایل‌های اکسل در سیستم:")
    if detected_subdirs:
        safe_print(f"   📂 پوشه‌های شناسایی‌شده: {len(detected_subdirs)} پوشه ({', '.join(detected_subdirs)})")
    safe_print(f"   📄 مجموع فایل‌های اکسل کشف شده برای ارزیابی: {len(files_list)} فایل")
    for fpath, flabel, fname in files_list:
        loc = f"در پوشه «{flabel}»" if flabel else f"مستقیم در پوشه گزارشات"
        safe_print(f"      • {fname} ({loc})")

    return detected_subdirs, files_list

# ==============================================================================
# ۷. تعیین سطوح کیفی سه‌گانه (Qualitative Tiers)
# ==============================================================================

def get_tier_3_levels(score, scale_mode='0-100'):
    """
    سطوح کیفی ۳ گانه مصوب: عالی | متوسط | ضعیف
    """
    if scale_mode == '0-100':
        if score >= 85.0:
            return "عالی"
        elif score >= 50.0:
            return "متوسط"
        else:
            return "ضعیف"
    else:  # مقیاس ۷۰ تا ۱۰۰
        if score >= 90.0:
            return "عالی"
        elif score >= 75.0:
            return "متوسط"
        else:
            return "ضعیف"

# ==============================================================================
# ۸. موتور اصلی ارزیابی دوره‌ای و تولید اکسل نهایی
# ==============================================================================

def detect_gender_sector(fname, folder_label, wb=None):
    """
    تشخیص بخش برادر / خواهر / مشترک از روی نام فایل، پوشه و کاربرگ‌ها
    """
    fname_norm = robust_text_norm(fname)
    folder_norm = robust_text_norm(folder_label)

    sis_patterns = ['خواهر', 'خواهران', 'خواهرها', 'بانوان', 'sister', 'sis']
    bro_patterns = ['برادر', 'برادران', 'برادرها', 'اقایان', 'آقایان', 'brother', 'bro']

    is_sis_fn = any(p in fname_norm for p in sis_patterns)
    is_bro_fn = any(p in fname_norm for p in bro_patterns)
    if is_sis_fn and not is_bro_fn:
        return 'sister', 'نام فایل (خواهران)'
    if is_bro_fn and not is_sis_fn:
        return 'brother', 'نام فایل (برادران)'

    is_sis_fol = any(p in folder_norm for p in sis_patterns)
    is_bro_fol = any(p in folder_norm for p in bro_patterns)
    if is_sis_fol and not is_bro_fol:
        return 'sister', 'پوشه (خواهران)'
    if is_bro_fol and not is_sis_fol:
        return 'brother', 'پوشه (برادران)'

    if wb is not None:
        sis_sheet = False
        bro_sheet = False
        for sname in wb.sheetnames:
            sn_norm = robust_text_norm(sname)
            if any(p in sn_norm for p in sis_patterns):
                sis_sheet = True
            if any(p in sn_norm for p in bro_patterns):
                bro_sheet = True
        if sis_sheet and not bro_sheet:
            return 'sister', 'نام شیت (خواهران)'
        if bro_sheet and not sis_sheet:
            return 'brother', 'نام شیت (برادران)'

    return 'joint', 'گزارش مشترک ناحیه'


def calc_section_metrics_and_score(branches_count, actuals, n_months, cfg):
    """
    محاسبه شاخص‌ها و نمره مستقل ۵۰ نمره‌ای هر بخش (خواهر / برادر)
    و تعیین میزان مازاد فعالیت بخش (surplus) جهت سرشکن به طرف مقابل
    """
    t_hoz = branches_count * cfg['hozori_mult']
    t_maj = branches_count * cfg['majazi_mult']
    t_kha = branches_count * cfg['khalagh_mult']
    t_tol = branches_count * cfg['tolid_mult']

    a_hoz = actuals['hozori']
    a_maj = actuals['majazi']
    a_kha = actuals['khalagh']
    a_tol = actuals['tolid']
    f_cnt = len(actuals['months_found'])

    r_hoz = (a_hoz / t_hoz) if t_hoz > 0 else 0.0
    r_maj = (a_maj / t_maj) if t_maj > 0 else 0.0
    r_kha = (a_kha / t_kha) if t_kha > 0 else 0.0
    r_tol = (a_tol / t_tol) if t_tol > 0 else 0.0
    r_rep = min(1.0, f_cnt / n_months) if n_months > 0 else 0.0

    # در سهم ۵۰ نمره‌ای بخش:
    # ۱. سبد آموزش (۶۰٪ از ۵۰ نمره = ۳۰ نمره)
    # ۱۸ نمره حضوری (۶۰٪ آموزش) + ۱۲ نمره مجازی (۴۰٪ آموزش) با جبران متقابل
    raw_training_pts = (18.0 * r_hoz) + (12.0 * r_maj)
    training_pts = min(30.0, raw_training_pts)
    surplus_training_pts = max(0.0, raw_training_pts - 30.0)

    # ۲. سواد رسانه خلاقانه (۱۵٪ از ۵۰ نمره = ۷.۵ نمره)
    raw_khalagh_pts = 7.5 * r_kha
    khalagh_pts = min(7.5, raw_khalagh_pts + surplus_training_pts)
    surplus_khalagh_pts = max(0.0, (raw_khalagh_pts + surplus_training_pts) - 7.5)

    # ۳. تولید محتوا (۲۰٪ از ۵۰ نمره = ۱۰ نمره)
    raw_tolid_pts = 10.0 * r_tol
    tolid_pts = min(10.0, raw_tolid_pts)
    surplus_tolid_pts = max(0.0, raw_tolid_pts - 10.0)

    # ۴. نمره گزارشات (۵٪ از ۵۰ نمره = ۲.۵ نمره)
    reports_pts = 2.5 * r_rep

    # جمع نمره مستقل (با سقف ۵۰ نمره)
    indep_unrounded = training_pts + khalagh_pts + tolid_pts + reports_pts
    indep_score = min(50.0, round(indep_unrounded, 1))

    # محاسبه کل امتیاز تولیدشده توسط بخش بدون اعمال سقف ۵۰:
    # شامل امتیاز شاخص‌ها + مازادهای احتمالی فراتر از سقف
    raw_score_full = raw_training_pts + raw_khalagh_pts + (10.0 * min(1.0, r_tol)) + reports_pts
    surplus_pts = max(0.0, round(raw_score_full - 50.0, 1))

    return {
        'branches': branches_count,
        't_hoz': t_hoz, 't_maj': t_maj, 't_kha': t_kha, 't_tol': t_tol,
        'a_hoz': a_hoz, 'a_maj': a_maj, 'a_kha': a_kha, 'a_tol': a_tol,
        'r_hoz': r_hoz, 'r_maj': r_maj, 'r_kha': r_kha, 'r_tol': r_tol, 'r_rep': r_rep,
        'training_pts': round(training_pts, 1),
        'khalagh_pts': round(khalagh_pts, 1),
        'tolid_pts': round(tolid_pts, 1),
        'reports_pts': round(reports_pts, 1),
        'independent_score': indep_score,
        'surplus_pts': surplus_pts,
        'months_found': actuals['months_found']
    }


def run_period_evaluation(selected_months=None, selected_scale=None):
    n_months = selected_months if selected_months in [2, 3, 6] else 3
    scale_mode = selected_scale if selected_scale in ['0-100', '70-100'] else '0-100'

    cfg = PERIOD_CONFIGS[n_months]
    scale_label_fa = "مقیاس واقعی (۰ تا ۱۰۰)" if scale_mode == '0-100' else "مقیاس استاندارد نسرا (۷۰ تا ۱۰۰)"
    score_header_fa = "نمره کل (۰-۱۰۰)" if scale_mode == '0-100' else "نمره نسرا (۷۰-۱۰۰)"

    safe_print("\n" + "=" * 90)
    safe_print(f"📌 دوره انتخابی: عملکرد {cfg['title']} ({cfg['title_en']})")
    safe_print(f"📊 مقیاس انتخابی نمره‌دهی: {scale_label_fa}")
    safe_print("⚖️ ساختار ارزیابی: ۵۰ نمره برادر + ۵۰ نمره خواهر = ۱۰۰ نمره کامل ناحیه")
    safe_print("🔄 منطق سرشکن: انتقال مازاد فعالیت خواهر یا برادر به طرف مقابل با ثبت دقیق منشأ نمره")
    safe_print("=" * 90)

    subdirs, all_files = scan_reports_directory('reports')
    safe_print("-" * 90)

    # مقداردهی اولیه آمار تجمعی ۳۲ شهرستان به تفکیک برادر و خواهر
    accumulated = {}
    for dn in DISTRICTS:
        accumulated[dn] = {
            'brother': {
                'files_count': 0, 'months_found': [], 'files': [],
                'hozori': 0, 'majazi': 0, 'khalagh': 0, 'tolid': 0
            },
            'sister': {
                'files_count': 0, 'months_found': [], 'files': [],
                'hozori': 0, 'majazi': 0, 'khalagh': 0, 'tolid': 0
            },
            'all_files_count': 0,
            'all_months_found': []
        }

    audit_logs = []

    # پردازش مستقیم تک‌تک فایل‌های کشف‌شده
    for fpath, folder_label, fname in all_files:
        audit_entry = {
            'filename': fname,
            'folder': folder_label,
            'path': fpath,
            'month': None,
            'district': None,
            'sector': 'مشترک',
            'reason': None,
            'hoz': 0, 'maj': 0, 'kha': 0, 'tol': 0,
            'status': 'ناموفق',
            'error_msg': ''
        }

        wb = None
        try:
            wb = load_workbook_robust(fpath)
            detected, detection_reason = detect_district_from_workbook(wb, fpath, folder_label)

            if not detected:
                msg = f"شناسایی ناحیه برای فایل '{fname}' (در پوشه '{folder_label}') ناموفق بود."
                safe_print(f"⚠️ {msg}")
                audit_entry['status'] = 'اخطار'
                audit_entry['error_msg'] = 'عدم شناسایی شهرستان'
                audit_logs.append(audit_entry)
                continue

            hoz_val, maj_val, kha_val, tol_val = extract_workbook_indicators(wb)
            sector, sector_reason = detect_gender_sector(fname, folder_label, wb)

            # برچسب‌گذاری ماه
            detected_month = detect_month_from_name(folder_label) or detect_month_from_name(fname)
            month_tag = detected_month or (folder_label if folder_label else f"گزارش {accumulated[detected]['all_files_count'] + 1}")

            accumulated[detected]['all_files_count'] += 1
            if month_tag not in accumulated[detected]['all_months_found']:
                accumulated[detected]['all_months_found'].append(month_tag)

            file_entry = f"{folder_label}/{fname}" if folder_label else fname

            if sector == 'brother':
                acc_sec = accumulated[detected]['brother']
                acc_sec['files_count'] += 1
                if month_tag not in acc_sec['months_found']:
                    acc_sec['months_found'].append(month_tag)
                acc_sec['files'].append(file_entry)
                acc_sec['hozori'] += hoz_val
                acc_sec['majazi'] += maj_val
                acc_sec['khalagh'] += kha_val
                acc_sec['tolid'] += tol_val
                sec_desc = "برادر"
            elif sector == 'sister':
                acc_sec = accumulated[detected]['sister']
                acc_sec['files_count'] += 1
                if month_tag not in acc_sec['months_found']:
                    acc_sec['months_found'].append(month_tag)
                acc_sec['files'].append(file_entry)
                acc_sec['hozori'] += hoz_val
                acc_sec['majazi'] += maj_val
                acc_sec['khalagh'] += kha_val
                acc_sec['tolid'] += tol_val
                sec_desc = "خواهر"
            else:
                # گزارش مشترک ناحیه: تسهیم عملکرد به نسبت حوزه‌های برادر و خواهر
                b_bro = BRANCH_GENDER_MAP[detected]['brother']
                b_sis = BRANCH_GENDER_MAP[detected]['sister']
                b_tot = b_bro + b_sis
                ratio_bro = b_bro / b_tot
                ratio_sis = b_sis / b_tot

                acc_b = accumulated[detected]['brother']
                acc_b['files_count'] += 1
                if month_tag not in acc_b['months_found']:
                    acc_b['months_found'].append(month_tag)
                acc_b['files'].append(file_entry)
                acc_b['hozori'] += int(round(hoz_val * ratio_bro))
                acc_b['majazi'] += int(round(maj_val * ratio_bro))
                acc_b['khalagh'] += int(round(kha_val * ratio_bro))
                acc_b['tolid'] += int(round(tol_val * ratio_bro))

                acc_s = accumulated[detected]['sister']
                acc_s['files_count'] += 1
                if month_tag not in acc_s['months_found']:
                    acc_s['months_found'].append(month_tag)
                acc_s['files'].append(file_entry)
                acc_s['hozori'] += int(round(hoz_val * ratio_sis))
                acc_s['majazi'] += int(round(maj_val * ratio_sis))
                acc_s['khalagh'] += int(round(kha_val * ratio_sis))
                acc_s['tolid'] += int(round(tol_val * ratio_sis))
                sec_desc = f"مشترک (برادر {int(round(ratio_bro*100))}% / خواهر {int(round(ratio_sis*100))}%)"

            audit_entry['district'] = detected
            audit_entry['reason'] = detection_reason
            audit_entry['sector'] = sec_desc
            audit_entry['month'] = month_tag
            audit_entry['hoz'] = hoz_val
            audit_entry['maj'] = maj_val
            audit_entry['kha'] = kha_val
            audit_entry['tol'] = tol_val
            audit_entry['status'] = 'موفق'
            audit_logs.append(audit_entry)

            src_info = f"«{folder_label}»" if folder_label else "مستقیم"
            safe_print(f"✓ [{detected}] ({sec_desc} | {src_info} | {month_tag}): +{hoz_val} حضوری | +{maj_val} مجازی | +{kha_val} خلاقانه | +{tol_val} تولید")

        except Exception as e:
            msg = f"خطا در پردازش فایل '{fname}': {e}"
            safe_print(f"❌ {msg}")
            audit_entry['status'] = 'خطا'
            audit_entry['error_msg'] = str(e)
            audit_logs.append(audit_entry)
        finally:
            if wb is not None:
                try:
                    if hasattr(wb, 'close'):
                        wb.close()
                except Exception:
                    pass

    safe_print("-" * 90)
    safe_print("📊 محاسبه نمرات تفکیکی برادر و خواهر و اعمال سرشکن مازاد فعالیت...")

    results = []
    for dn in DISTRICTS:
        b_info = BRANCH_GENDER_MAP[dn]
        b_bro = b_info['brother']
        b_sis = b_info['sister']
        b_tot = b_info['total']

        acc = accumulated[dn]
        res_b = calc_section_metrics_and_score(b_bro, acc['brother'], n_months, cfg)
        res_s = calc_section_metrics_and_score(b_sis, acc['sister'], n_months, cfg)

        sc_b = res_b['independent_score']
        surp_b = res_b['surplus_pts']
        sc_s = res_s['independent_score']
        surp_s = res_s['surplus_pts']

        def_b = max(0.0, round(50.0 - sc_b, 1))
        def_s = max(0.0, round(50.0 - sc_s, 1))

        transfer_b2s = 0.0
        transfer_s2b = 0.0
        spillover_status = "بدون سرشکن مازاد"
        bro_origin = f"{sc_b:.1f} از ۵۰ (مستقل)"
        sis_origin = f"{sc_s:.1f} از ۵۰ (مستقل)"

        if surp_b > 0 and def_s > 0:
            transfer_b2s = min(surp_b, def_s)
            final_b = 50.0
            final_s = round(sc_s + transfer_b2s, 1)
            spillover_status = f"+{transfer_b2s:.1f} نمره مازاد از برادر به خواهر"
            bro_origin = f"۵۰.۰ مستقل (+ {surp_b:.1f} مازاد اهداشده)"
            sis_origin = f"{sc_s:.1f} مستقل + {transfer_b2s:.1f} نمره از مازاد برادر"
        elif surp_s > 0 and def_b > 0:
            transfer_s2b = min(surp_s, def_b)
            final_s = 50.0
            final_b = round(sc_b + transfer_s2b, 1)
            spillover_status = f"+{transfer_s2b:.1f} نمره مازاد از خواهر به برادر"
            sis_origin = f"۵۰.۰ مستقل (+ {surp_s:.1f} مازاد اهداشده)"
            bro_origin = f"{sc_b:.1f} مستقل + {transfer_s2b:.1f} نمره از مازاد خواهر"
        elif sc_b >= 50.0 and sc_s >= 50.0:
            final_b = 50.0
            final_s = 50.0
            spillover_status = "هر دو بخش ۱۰۰٪ کامل (بدون نیاز به سرشکن)"
            bro_origin = "۵۰.۰ کامل (مستقل)"
            sis_origin = "۵۰.۰ کامل (مستقل)"
        else:
            final_b = sc_b
            final_s = sc_s
            spillover_status = "بدون مازاد قابل انتقال"
            bro_origin = f"{sc_b:.1f} از ۵۰ (مستقل)"
            sis_origin = f"{sc_s:.1f} از ۵۰ (مستقل)"

        score_real = round(final_b + final_s, 1)
        score_nasra = round(70.0 + (30.0 * (score_real / 100.0)), 1)

        if scale_mode == '0-100':
            final_score = score_real
            tier = get_tier_3_levels(score_real, '0-100')
        else:
            final_score = score_nasra
            tier = get_tier_3_levels(score_nasra, '70-100')

        all_months = sorted(list(set(acc['brother']['months_found'] + acc['sister']['months_found'])))
        f_cnt = len(all_months)

        if f_cnt >= n_months:
            status_desc = f"کامل ({f_cnt} از {n_months} ماه)"
        elif f_cnt > 0:
            status_desc = f"کسری: تحویل {f_cnt} از {n_months} ماه"
        else:
            status_desc = f"فاقد گزارش (عملکرد ۰ در کل {n_months} ماه)"

        results.append({
            'district': dn,
            'branches_bro': b_bro,
            'branches_sis': b_sis,
            'branches_total': b_tot,
            'score_bro_ind': sc_b,
            'surplus_bro': surp_b,
            'score_sis_ind': sc_s,
            'surplus_sis': surp_s,
            'transfer_b2s': transfer_b2s,
            'transfer_s2b': transfer_s2b,
            'spillover_status': spillover_status,
            'final_score_bro': final_b,
            'final_score_sis': final_s,
            'score_real': score_real,
            'score_nasra': score_nasra,
            'score': final_score,
            'tier': tier,
            'bro_origin': bro_origin,
            'sis_origin': sis_origin,
            'status_desc': status_desc,
            'res_bro': res_b,
            'res_sis': res_s,
            'months_found': all_months
        })

    active_threshold = 0.0 if scale_mode == '0-100' else 70.0
    sorted_by_score = sorted(results, key=lambda x: (x['score'], x['score_real']), reverse=True)
    rank_map = {}
    active_rank = 1
    for item in sorted_by_score:
        dn = item['district']
        if item['score'] > active_threshold:
            rank_map[dn] = active_rank
            active_rank += 1
        else:
            rank_map[dn] = "-"

    for item in results:
        item['rank'] = rank_map[item['district']]

    # ==========================================
    # تولید فایل اکسل متمرکز جامع چهار شیته
    # ==========================================
    excel_filename = "نمرات_نهایی_نواحی.xlsx"
    script_dir = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd()
    out_path = os.path.join(script_dir, excel_filename)

    wb = openpyxl.Workbook()

    font_title = Font(name='Calibri', size=13, bold=True, color='1E3A8A')
    font_td = Font(name='Calibri', size=11, bold=False, color='0F172A')
    font_bold = Font(name='Calibri', size=11, bold=True, color='0F172A')
    font_score = Font(name='Calibri', size=12, bold=True, color='047857')
    font_score_alt = Font(name='Calibri', size=11, bold=True, color='1E40AF')
    font_th = Font(name='Calibri', size=11, bold=True, color='FFFFFF')
    font_copy_dn = Font(name='Calibri', size=12, bold=True, color='0F172A')
    font_copy_sc = Font(name='Calibri', size=12, bold=True, color='047857')

    fill_copy_header = PatternFill(start_color='059669', end_color='059669', fill_type='solid')
    fill_compare_header = PatternFill(start_color='1F4E79', end_color='1F4E79', fill_type='solid')
    fill_sub_header = PatternFill(start_color='334155', end_color='334155', fill_type='solid')
    fill_audit_header = PatternFill(start_color='374151', end_color='374151', fill_type='solid')

    fill_tier_ali = PatternFill(start_color='D1FAE5', end_color='D1FAE5', fill_type='solid')
    fill_tier_motevaset = PatternFill(start_color='FEF3C7', end_color='FEF3C7', fill_type='solid')
    fill_tier_zaeef = PatternFill(start_color='FEE2E2', end_color='FEE2E2', fill_type='solid')
    fill_score_col = PatternFill(start_color='ECFDF5', end_color='ECFDF5', fill_type='solid')
    fill_bro_col = PatternFill(start_color='EFF6FF', end_color='EFF6FF', fill_type='solid')
    fill_sis_col = PatternFill(start_color='FDF2F8', end_color='FDF2F8', fill_type='solid')

    border_thin = Border(
        left=Side(style='thin', color='CBD5E1'), right=Side(style='thin', color='CBD5E1'),
        top=Side(style='thin', color='CBD5E1'), bottom=Side(style='thin', color='CBD5E1')
    )

    align_center = Alignment(horizontal='center', vertical='center')
    align_right = Alignment(horizontal='right', vertical='center')

    # ------------------------------------------
    # شیت ۱: فقط نام و نمره (ساده و آماده کپی مستقیم)
    # ------------------------------------------
    ws_raw = wb.active
    ws_raw.title = "فقط نام و نمره (ساده)"
    ws_raw.views.sheetView[0].rightToLeft = True

    ws_raw['A1'] = "نام ناحیه"
    ws_raw['B1'] = score_header_fa
    ws_raw['A1'].font = font_th
    ws_raw['B1'].font = font_th
    ws_raw['A1'].fill = fill_copy_header
    ws_raw['B1'].fill = fill_copy_header
    ws_raw['A1'].alignment = align_center
    ws_raw['B1'].alignment = align_center
    ws_raw['A1'].border = border_thin
    ws_raw['B1'].border = border_thin

    for idx, r in enumerate(results, start=2):
        ws_raw.cell(row=idx, column=1, value=r['district']).alignment = align_right
        ws_raw.cell(row=idx, column=2, value=r['score']).alignment = align_center
        ws_raw.cell(row=idx, column=1).font = font_copy_dn
        ws_raw.cell(row=idx, column=2).font = font_copy_sc
        ws_raw.cell(row=idx, column=1).border = border_thin
        ws_raw.cell(row=idx, column=2).border = border_thin

    ws_raw.column_dimensions['A'].width = 25
    ws_raw.column_dimensions['B'].width = 22

    # ------------------------------------------
    # شیت ۲: کارنامه تجمیعی تفکیک برادر و خواهر
    # ------------------------------------------
    ws_comp = wb.create_sheet(title="کارنامه تجمیعی برادر و خواهر")
    ws_comp.views.sheetView[0].rightToLeft = True

    ws_comp.merge_cells('A1:Q1')
    ws_comp['A1'] = f"کارنامه جامع ارزیابی دوره {cfg['title']} با تفکیک برادر و خواهر (۵۰ نمره برادر + ۵۰ نمره خواهر = ۱۰۰ نمره کل)"
    ws_comp['A1'].font = font_title
    ws_comp['A1'].alignment = align_center

    headers_comp = [
        ('ردیف', 7), ('نام ناحیه (شهرستان)', 22),
        ('حوزه برادر', 11), ('حوزه خواهر', 11), ('مجموع حوزه', 11),
        ('نمره مستقل برادر (از ۵۰)', 18), ('مازاد برادر', 12),
        ('نمره مستقل خواهر (از ۵۰)', 18), ('مازاد خواهر', 12),
        ('وضعیت سرشکن مازاد', 28),
        ('نمره نهایی برادر (از ۵۰)', 18), ('نمره نهایی خواهر (از ۵۰)', 18),
        ('نمره کل ناحیه (۰-۱۰۰)', 18), ('نمره نسرا (۷۰-۱۰۰)', 18),
        ('سطح کیفی', 14), ('رتبه استانی', 12),
        ('شفاف‌سازی منشأ نمره و توضیحات', 38)
    ]

    for c_idx, (h_title, w) in enumerate(headers_comp, start=1):
        cell = ws_comp.cell(row=3, column=c_idx, value=h_title)
        cell.font = font_th
        cell.fill = fill_compare_header
        cell.alignment = align_center
        cell.border = border_thin
        ws_comp.column_dimensions[get_column_letter(c_idx)].width = w

    for idx, r in enumerate(results, start=1):
        row_num = 3 + idx
        ws_comp.cell(row=row_num, column=1, value=idx).alignment = align_center
        ws_comp.cell(row=row_num, column=2, value=r['district']).alignment = align_right
        ws_comp.cell(row=row_num, column=3, value=r['branches_bro']).alignment = align_center
        ws_comp.cell(row=row_num, column=4, value=r['branches_sis']).alignment = align_center
        ws_comp.cell(row=row_num, column=5, value=r['branches_total']).alignment = align_center
        ws_comp.cell(row=row_num, column=6, value=r['score_bro_ind']).alignment = align_center
        ws_comp.cell(row=row_num, column=7, value=r['surplus_bro']).alignment = align_center
        ws_comp.cell(row=row_num, column=8, value=r['score_sis_ind']).alignment = align_center
        ws_comp.cell(row=row_num, column=9, value=r['surplus_sis']).alignment = align_center
        ws_comp.cell(row=row_num, column=10, value=r['spillover_status']).alignment = align_center
        ws_comp.cell(row=row_num, column=11, value=r['final_score_bro']).alignment = align_center
        ws_comp.cell(row=row_num, column=12, value=r['final_score_sis']).alignment = align_center
        ws_comp.cell(row=row_num, column=13, value=r['score_real']).alignment = align_center
        ws_comp.cell(row=row_num, column=14, value=r['score_nasra']).alignment = align_center
        ws_comp.cell(row=row_num, column=15, value=r['tier']).alignment = align_center
        ws_comp.cell(row=row_num, column=16, value=r['rank']).alignment = align_center

        explanation = f"برادر: {r['bro_origin']} | خواهر: {r['sis_origin']}"
        ws_comp.cell(row=row_num, column=17, value=explanation).alignment = align_right

        # استایل‌دهی سلول‌ها
        ws_comp.cell(row=row_num, column=1).font = font_td
        ws_comp.cell(row=row_num, column=2).font = font_copy_dn
        ws_comp.cell(row=row_num, column=3).font = font_td
        ws_comp.cell(row=row_num, column=4).font = font_td
        ws_comp.cell(row=row_num, column=5).font = font_td

        ws_comp.cell(row=row_num, column=6).font = font_td
        ws_comp.cell(row=row_num, column=7).font = font_td
        ws_comp.cell(row=row_num, column=8).font = font_td
        ws_comp.cell(row=row_num, column=9).font = font_td
        ws_comp.cell(row=row_num, column=10).font = font_bold

        ws_comp.cell(row=row_num, column=11).font = font_bold
        ws_comp.cell(row=row_num, column=11).fill = fill_bro_col
        ws_comp.cell(row=row_num, column=12).font = font_bold
        ws_comp.cell(row=row_num, column=12).fill = fill_sis_col

        ws_comp.cell(row=row_num, column=13).font = font_copy_sc
        ws_comp.cell(row=row_num, column=13).fill = fill_score_col
        ws_comp.cell(row=row_num, column=14).font = font_score_alt
        ws_comp.cell(row=row_num, column=15).font = font_bold
        ws_comp.cell(row=row_num, column=16).font = font_bold
        ws_comp.cell(row=row_num, column=17).font = font_td

        tier_cell = ws_comp.cell(row=row_num, column=15)
        if r['tier'] == 'عالی': tier_cell.fill = fill_tier_ali
        elif r['tier'] == 'متوسط': tier_cell.fill = fill_tier_motevaset
        else: tier_cell.fill = fill_tier_zaeef

        for c in range(1, 18):
            ws_comp.cell(row=row_num, column=c).border = border_thin

    # ------------------------------------------
    # شیت ۳: شاخص‌های تفکیکی برادر و خواهر
    # ------------------------------------------
    ws_detail = wb.create_sheet(title="شاخص‌های تفکیکی برادر و خواهر")
    ws_detail.views.sheetView[0].rightToLeft = True

    ws_detail.merge_cells('A1:L1')
    ws_detail['A1'] = "جزئیات تحقق شاخص‌های چهارگانه به تفکیک بخش برادر و خواهر در هر ناحیه"
    ws_detail['A1'].font = font_title
    ws_detail['A1'].alignment = align_center

    headers_detail = [
        ('ردیف', 7), ('نام ناحیه', 20), ('بخش', 12), ('حوزه', 8),
        ('آموزش حضوری (عملکرد/هدف)', 22), ('آموزش مجازی (عملکرد/هدف)', 22),
        ('سهم آموزش (از ۳۰)', 16),
        ('سواد رسانه خلاقانه (عملکرد/هدف)', 24), ('سهم خلاقانه (از ۷.۵)', 16),
        ('تولید محتوا (عملکرد/هدف)', 22), ('سهم تولیدات (از ۱۰)', 16),
        ('نمره گزارشات (از ۲.۵)', 16), ('نمره مستقل بخش (از ۵۰)', 20)
    ]

    for c_idx, (h_title, w) in enumerate(headers_detail, start=1):
        cell = ws_detail.cell(row=3, column=c_idx, value=h_title)
        cell.font = font_th
        cell.fill = fill_sub_header
        cell.alignment = align_center
        cell.border = border_thin
        ws_detail.column_dimensions[get_column_letter(c_idx)].width = w

    row_ptr = 4
    for idx, r in enumerate(results, start=1):
        rb = r['res_bro']
        rs = r['res_sis']

        # سطر برادر
        ws_detail.cell(row=row_ptr, column=1, value=idx).alignment = align_center
        ws_detail.cell(row=row_ptr, column=2, value=r['district']).alignment = align_right
        ws_detail.cell(row=row_ptr, column=3, value='برادران').alignment = align_center
        ws_detail.cell(row=row_ptr, column=4, value=rb['branches']).alignment = align_center
        ws_detail.cell(row=row_ptr, column=5, value=f"{rb['a_hoz']:,} / {rb['t_hoz']:,}").alignment = align_center
        ws_detail.cell(row=row_ptr, column=6, value=f"{rb['a_maj']:,} / {rb['t_maj']:,}").alignment = align_center
        ws_detail.cell(row=row_ptr, column=7, value=rb['training_pts']).alignment = align_center
        ws_detail.cell(row=row_ptr, column=8, value=f"{rb['a_kha']:,} / {rb['t_kha']:,}").alignment = align_center
        ws_detail.cell(row=row_ptr, column=9, value=rb['khalagh_pts']).alignment = align_center
        ws_detail.cell(row=row_ptr, column=10, value=f"{rb['a_tol']:,} / {rb['t_tol']:,}").alignment = align_center
        ws_detail.cell(row=row_ptr, column=11, value=rb['tolid_pts']).alignment = align_center
        ws_detail.cell(row=row_ptr, column=12, value=rb['reports_pts']).alignment = align_center
        ws_detail.cell(row=row_ptr, column=13, value=rb['independent_score']).alignment = align_center

        for c in range(1, 14):
            cell = ws_detail.cell(row=row_ptr, column=c)
            cell.font = font_td
            cell.border = border_thin
            cell.fill = fill_bro_col
        ws_detail.cell(row=row_ptr, column=13).font = font_bold
        row_ptr += 1

        # سطر خواهر
        ws_detail.cell(row=row_ptr, column=1, value=idx).alignment = align_center
        ws_detail.cell(row=row_ptr, column=2, value=r['district']).alignment = align_right
        ws_detail.cell(row=row_ptr, column=3, value='خواهران').alignment = align_center
        ws_detail.cell(row=row_ptr, column=4, value=rs['branches']).alignment = align_center
        ws_detail.cell(row=row_ptr, column=5, value=f"{rs['a_hoz']:,} / {rs['t_hoz']:,}").alignment = align_center
        ws_detail.cell(row=row_ptr, column=6, value=f"{rs['a_maj']:,} / {rs['t_maj']:,}").alignment = align_center
        ws_detail.cell(row=row_ptr, column=7, value=rs['training_pts']).alignment = align_center
        ws_detail.cell(row=row_ptr, column=8, value=f"{rs['a_kha']:,} / {rs['t_kha']:,}").alignment = align_center
        ws_detail.cell(row=row_ptr, column=9, value=rs['khalagh_pts']).alignment = align_center
        ws_detail.cell(row=row_ptr, column=10, value=f"{rs['a_tol']:,} / {rs['t_tol']:,}").alignment = align_center
        ws_detail.cell(row=row_ptr, column=11, value=rs['tolid_pts']).alignment = align_center
        ws_detail.cell(row=row_ptr, column=12, value=rs['reports_pts']).alignment = align_center
        ws_detail.cell(row=row_ptr, column=13, value=rs['independent_score']).alignment = align_center

        for c in range(1, 14):
            cell = ws_detail.cell(row=row_ptr, column=c)
            cell.font = font_td
            cell.border = border_thin
            cell.fill = fill_sis_col
        ws_detail.cell(row=row_ptr, column=13).font = font_bold
        row_ptr += 1

    # ------------------------------------------
    # شیت ۴: گزارش پایش و ردگیری فایل‌های ورودی (Audit Trail)
    # ------------------------------------------
    ws_audit = wb.create_sheet(title="پایش فایل‌های ورودی")
    ws_audit.views.sheetView[0].rightToLeft = True

    ws_audit.merge_cells('A1:M1')
    ws_audit['A1'] = "گزارش وضعیت شناسایی، تفکیک جنسیتی و استخراج تک‌تک فایل‌های اکسل در سامانه"
    ws_audit['A1'].font = font_title
    ws_audit['A1'].alignment = align_center

    headers_audit = [
        ('ردیف', 7), ('نام فایل', 28), ('پوشه / برچسب', 18), ('ماه منتسب', 12),
        ('ناحیه شناسایی‌شده', 20), ('بخش منتسب', 24), ('روش شناسایی', 20),
        ('حضوری', 11), ('مجازی', 11), ('خلاقانه', 11), ('تولیدات', 11),
        ('وضعیت', 11), ('توضیحات / خطا', 28)
    ]

    for c_idx, (h_title, w) in enumerate(headers_audit, start=1):
        cell = ws_audit.cell(row=3, column=c_idx, value=h_title)
        cell.font = font_th
        cell.fill = fill_audit_header
        cell.alignment = align_center
        cell.border = border_thin
        ws_audit.column_dimensions[get_column_letter(c_idx)].width = w

    for idx, a in enumerate(audit_logs, start=1):
        row_num = 3 + idx
        ws_audit.cell(row=row_num, column=1, value=idx).alignment = align_center
        ws_audit.cell(row=row_num, column=2, value=a['filename']).alignment = align_right
        ws_audit.cell(row=row_num, column=3, value=a['folder']).alignment = align_center
        ws_audit.cell(row=row_num, column=4, value=a['month'] or '-').alignment = align_center
        ws_audit.cell(row=row_num, column=5, value=a['district'] or '-').alignment = align_right
        ws_audit.cell(row=row_num, column=6, value=a['sector']).alignment = align_center
        ws_audit.cell(row=row_num, column=7, value=a['reason'] or '-').alignment = align_center
        ws_audit.cell(row=row_num, column=8, value=a['hoz']).alignment = align_center
        ws_audit.cell(row=row_num, column=9, value=a['maj']).alignment = align_center
        ws_audit.cell(row=row_num, column=10, value=a['kha']).alignment = align_center
        ws_audit.cell(row=row_num, column=11, value=a['tol']).alignment = align_center
        ws_audit.cell(row=row_num, column=12, value=a['status']).alignment = align_center
        ws_audit.cell(row=row_num, column=13, value=a['error_msg']).alignment = align_right

        status_cell = ws_audit.cell(row=row_num, column=12)
        if a['status'] == 'موفق':
            status_cell.fill = fill_tier_ali
        elif a['status'] == 'اخطار':
            status_cell.fill = fill_tier_motevaset
        else:
            status_cell.fill = fill_tier_zaeef

        for c in range(1, 14):
            ws_audit.cell(row=row_num, column=c).font = font_td
            ws_audit.cell(row=row_num, column=c).border = border_thin

    # ذخیره‌سازی فایل اکسل
    wb.save(out_path)
    if os.getcwd() != script_dir:
        try:
            wb.save(os.path.join(os.getcwd(), excel_filename))
        except Exception:
            pass

    # چاپ خروجی در ترمینال
    safe_print("\n" + "=" * 115)
    safe_print(f"📋 جدول نمرات دوره {cfg['title']} نواحی نسرا (۵۰ نمره برادر + ۵۰ نمره خواهر = ۱۰۰ نمره کل) - {scale_label_fa}:")
    safe_print("=" * 115)
    safe_print(f"{'ردیف':^5} | {'نام ناحیه (شهرستان)':<18} | {score_header_fa:^16} | {'برادر (۵۰)':^11} | {'خواهر (۵۰)':^11} | {'وضعیت سرشکن مازاد':^28} | {'سطح کیفی':^9} | {'رتبه':^6}")
    safe_print("-" * 115)
    for idx, r in enumerate(results, start=1):
        safe_print(f"{idx:^5} | {r['district']:<18} | {r['score']:^16.1f} | {r['final_score_bro']:^11.1f} | {r['final_score_sis']:^11.1f} | {r['spillover_status']:<28} | {r['tier']:^9} | {str(r['rank']):^6}")
    safe_print("=" * 115)

    safe_print(f"\n🎉 فایل اکسل متمرکز با موفقیت تولید شد:")
    safe_print(f"   📄 «{out_path}»")
    safe_print(f"\n💡 شیت ۱ («فقط نام و نمره (ساده)»): ستون‌های آماده کپی مستقیم برای سامانه مدیریت.")
    safe_print("💡 شیت ۲ («کارنامه تجمیعی برادر و خواهر»): نمره ۵۰ خواهر و ۵۰ برادر، سرشکن مازاد و شفاف‌سازی منشأ نمره.")
    safe_print("💡 شیت ۳ («شاخص‌های تفکیکی برادر و خواهر»): ریز عملکرد ۴ شاخص به تفکیک برادران و خواهران.")
    safe_print("💡 شیت ۴ («پایش فایل‌های ورودی»): ردگیری فایل‌ها و تشخیص بخش (برادر / خواهر / مشترک).")
    safe_print("=" * 115)

    if sys.platform == 'win32':
        try:
            os.startfile(out_path)
        except Exception:
            pass

    return results

if __name__ == '__main__':
    arg_m = 3
    arg_scale = '0-100'

    # بررسی آرگومان‌های نام‌دار یا موقعیتی خط فرمان
    if len(sys.argv) > 1:
        import argparse
        parser = argparse.ArgumentParser(description="محاسبه نمرات دوره‌ای نواحی نسرا")
        parser.add_argument('positional_args', nargs='*', help="ماه و مقیاس")
        parser.add_argument('-m', '--months', type=int, choices=[2, 3, 6], help="تعداد ماه‌ها (2، 3 یا 6)")
        parser.add_argument('-s', '--scale', choices=['0-100', '70-100', '0', '70', 'real', 'nasra'], help="مقیاس نمره‌دهی")
        
        parsed, _ = parser.parse_known_args()
        
        if parsed.months:
            arg_m = parsed.months
        if parsed.scale:
            if parsed.scale in ['70-100', '70', 'nasra']:
                arg_scale = '70-100'
            else:
                arg_scale = '0-100'

        for pos in parsed.positional_args:
            pos_str = str(pos).strip().lower()
            if pos_str in ['2', '3', '6'] and not parsed.months:
                arg_m = int(pos_str)
            elif pos_str in ['70-100', '70', 'nasra', '2'] and not parsed.scale:
                arg_scale = '70-100'
            elif pos_str in ['0-100', '0', 'real', '1'] and not parsed.scale:
                arg_scale = '0-100'

    # در صورت اجرای تعاملی بدون پارامترهای خط فرمان
    if len(sys.argv) == 1:
        safe_print("\n=======================================================")
        safe_print("  سامانه ارزیابی عملکرد دوره‌ای نواحی نسرا (اصفهان)")
        safe_print("=======================================================")
        safe_print("لطفاً بازه زمانی ارزیابی را انتخاب فرمایید:")
        safe_print("  [1] عملکرد ۲ ماهه")
        safe_print("  [2] عملکرد ۳ ماهه (فصلی - پیش‌فرض)")
        safe_print("  [3] عملکرد ۶ ماهه")
        
        try:
            choice = input("\nشماره گزینه (1 / 2 / 3) [پیش‌فرض 2]: ").strip()
            if choice == '1':
                arg_m = 2
            elif choice == '3':
                arg_m = 6
            else:
                arg_m = 3
        except (EOFError, KeyboardInterrupt):
            arg_m = 3

        safe_print("\nلطفاً مقیاس نمره‌دهی مورد نظر را انتخاب فرمایید:")
        safe_print("  [1] مقیاس واقعی (۰ تا ۱۰۰ - پیش‌فرض)")
        safe_print("  [2] مقیاس استاندارد نسرا (۷۰ تا ۱۰۰)")
        
        try:
            choice_sc = input("\nشماره گزینه (1 / 2) [پیش‌فرض 1]: ").strip()
            if choice_sc == '2':
                arg_scale = '70-100'
            else:
                arg_scale = '0-100'
        except (EOFError, KeyboardInterrupt):
            arg_scale = '0-100'

    run_period_evaluation(selected_months=arg_m, selected_scale=arg_scale)
