# شبیه‌ساز محلی (فقط برای توسعه — در Apps Script کپی نشود)
کد `nasra-gas/*.gs` را با نسخهٔ حافظه‌ای سرویس‌های گوگل و یک تلگرام ساختگی اجرا می‌کند.

    node tools/sim/run.js            # runTests() ← باید «N passed» چاپ شود
    node tools/sim/scenario_samples.js
    node tools/sim/scenario_province_media.js # نقش استانی: ثبت‌نام، فرم، ویرایش، بررسی، اکسل و مدرسان
    node tools/sim/scenario_form.js
    node tools/sim/scenario_types.js
    node tools/sim/scenario_media.js
    node tools/sim/scenario_score.js
    node tools/sim/scenario_roles.js   # نقش در ثبت‌نام، منوی فضای مجازی، گزارش‌های من
    node tools/sim/scenario_users.js   # پنل ← کاربران: جستجو با شماره / ناحیه ← نقش
    node tools/sim/load_order.js       # ترتیب بارگذاری فایل‌ها (باید 0 باشد)
    node tools/sim/scenario_pending.js # یادآوری گزارش‌های در انتظار: لینک / ارسال دوباره
    node tools/sim/scenario_span.js    # آمار و اکسل بازه دلخواه: گزینه آماده / تقویم / تایپ دو تاریخ
    node tools/sim/scenario_card.js    # صدور کارنامه: ۳ ماهه / بازه دلخواه / ماه ← ناحیه ← خواهر/برادر/تجمیعی
    node tools/sim/scenario_target.js  # 🎯 حدانتظار من: منوی همکاران ← دکمه ۱ ماهه / ۳ ماهه ← حد انتظار بخش خود
    node tools/sim/scenario_teachers.js # 👨‍🏫 مدرسان ← 🏆 مدرسان برتر (استان/ناحیه/اکسل) + مدرسان فعال (بازه ← ناحیه ← فعال/غیرفعال + اکسل) / انتخاب ناحیه
    node tools/sim/scenario_skyroom.js # 🖥 اسکای روم: درخواست کلاس (تقویم، کدملی) ← گروه ادمین‌ها ← ارسال لینک / رد
    node tools/sim/scenario_manager.js # 🎖 نقش مدیر: فقط ادمین می‌دهد، بدون ارسال، 🏛 عملکرد نواحی (ماه ← برادران/خواهران/تجمیعی)، 👥 اعضای نواحی
    node tools/sim/scenario_access.js # 🔐 دسترسی نقش‌ها + 🔒 بستن موقت ارسال گزارش (فرم نیمه‌کاره، اصلاح آزاد، زمان باز شدن، اطلاع به همکاران)
    node tools/sim/scenario_pending_edit.js # ✏️ ویرایش / 🗑 حذف گزارش در انتظار (همکار) ← پاک‌شدن نسخه قبلی از گروه ← برداشتن دکمه‌ها بعد از تصمیم ادمین
    node tools/sim/scenario_reconsider.js # 🔄 تجدید نظر: تایید/رد اشتباه ← دوباره در انتظار (حذف پست کانال) ← دلیل‌های تازه رد
    node tools/sim/scenario_topics.js  # 🗂 تاپیک‌های گروه ادمین‌ها: /topic ← دکمه بخش ← ارسال در تاپیک خودش، تاپیک پاک‌شده، ارتقای گروه
    node tools/sim/scenario_install.js # checkInstall: فایل قدیمی‌ای که تابع تازه ندارد یا تغییر داخل تابعش را ندارد پیدا شود
