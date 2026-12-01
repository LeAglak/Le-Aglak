/* Language switch: English <-> Arabic (RTL) for every page.
   How it works: the pages stay written in English. When the language is Arabic, this file
   translates every text on the screen (also text the pages build later with JavaScript)
   using the dictionary below, and turns the page right-to-left.
   To add or fix a word: edit the D list (exact texts) or PAT (texts with numbers/names). */
(function () {
  var LANG = 'en';
  try { LANG = localStorage.getItem('lang') === 'ar' ? 'ar' : 'en'; } catch (e) {}
  var BRAND = 'لأجلك';

  /* ---------- exact texts: English -> Arabic ---------- */
  var D = {
    "All shops": "كل المتاجر", "All shops (order)": "كل المتاجر (اطلب)", "My orders": "طلباتي", "Track order on map": "تتبع الطلب على الخريطة", "Track on map": "تتبع على الخريطة",
    "Track order": "تتبع الطلب", "Follow your order on the map.": "تابع طلبك على الخريطة.", "Shop": "المتجر", "Delivery address": "عنوان التوصيل", "Courier (live)": "المندوب (مباشر)",
    "Live location": "الموقع المباشر", "Directions (OpenStreetMap)": "الاتجاهات (OpenStreetMap)", "Use my current location as the delivery point": "استخدم موقعي الحالي كنقطة توصيل",
    "Delivery point updated.": "تم تحديث نقطة التوصيل.", "Delivered ✓": "تم التوصيل ✓", "Map": "الخريطة", "Live": "مباشر",
    "You cannot order from your own shop": "مينفعش تطلب من متجرك",
    "The order is ready and waiting for a courier": "الطلب جاهز وبيستنى مندوب", "The courier is on the way with the order": "المندوب في الطريق بالطلب", "The order was delivered": "الطلب اتوصّل",
    "The shop is preparing the order": "المحل بيحضّر الطلب", "Waiting for the shop to accept the order": "مستنيين المحل يوافق على الطلب",
    "Your location is shared with the customer and the shop only while you carry an order.": "موقعك بيتشارك مع العميل والمتجر وانت شايل طلب بس.",
    "Your courier": "المندوب بتاعك", "Courier:": "المندوب:",
    /* order stages, city and pick-up address */
    "City": "المدينة",
    "Your city": "مدينتك",
    "Choose your city": "اختار مدينتك",
    "City (delivery works only inside your city)": "المدينة (التوصيل بيشتغل جوه مدينتك بس)",
    "Pick up from": "الاستلام من",
    "Open in Maps": "افتح في الخرائط",
    "Address not set. Ask the owner in chat.": "العنوان مش متسجل. اسأل الأونر في الشات.",
    "Ask the owner for the address in chat": "اسأل الأونر عن العنوان في الشات",
    "Please choose your city.": "اختار مدينتك الأول.",
    "This shop cannot deliver to your city.": "المحل ده مبيوصّلش لمدينتك.",
    "Choose your city for delivery": "اختار مدينتك للتوصيل",
    "Choose the city of your business": "اختار مدينة نشاطك",
    "Waiting for the shop to accept your order": "مستنيين المحل يوافق على طلبك",
    "The shop is preparing your order": "المحل بيحضّر طلبك",
    "Your order is ready. Pick it up from the shop.": "طلبك جاهز. استلمه من المحل.",
    "A courier is on the way with your order": "المندوب في الطريق إليك بطلبك",
    "Your order is ready and waiting for a courier": "طلبك جاهز وبيستنى مندوب",
    "You picked up this order": "استلمت الطلب ده",
    "Your order was delivered": "طلبك اتوصّل",
    "Ready for courier": "جاهز للمندوب",
    "Ready for pick-up": "جاهز للاستلام",
    "Preparing": "بيتحضّر",
    "Received": "اتستلم",
    "On the way": "في الطريق",
    "Delivered": "اتوصّل",
    "Picked up": "اتسلّم",
    "Cancelled by customer": "اتلغى من العميل",
    "Rejected / cancelled": "اترفض / اتلغى",
    "← Back to received": "→ رجوع لمرحلة الاستلام",
    "← Back to preparing": "→ رجوع لمرحلة التحضير",
    "A courier already took this order": "المندوب خد الطلب ده بالفعل",
    "Cairo": "القاهرة",
    "Giza": "الجيزة",
    "Alexandria": "الإسكندرية",
    "Ismailia": "الإسماعيلية",
    "Port Said": "بورسعيد",
    "Suez": "السويس",
    "Sharqia": "الشرقية",
    "Dakahlia": "الدقهلية",
    "Gharbia": "الغربية",
    "Qalyubia": "القليوبية",
    "Monufia": "المنوفية",
    "Beheira": "البحيرة",
    "Kafr El Sheikh": "كفر الشيخ",
    "Damietta": "دمياط",
    "Fayoum": "الفيوم",
    "Beni Suef": "بني سويف",
    "Minya": "المنيا",
    "Assiut": "أسيوط",
    "Sohag": "سوهاج",
    "Qena": "قنا",
    "Luxor": "الأقصر",
    "Aswan": "أسوان",
    "Red Sea": "البحر الأحمر",
    "Matrouh": "مطروح",
    "North Sinai": "شمال سيناء",
    "South Sinai": "جنوب سيناء",
    "New Valley": "الوادي الجديد",
    /* brand + shared */
    "Le'Aglak": BRAND, "Loading…": "جاري التحميل…", "Back": "رجوع", "← Back": "→ رجوع", "← Back to dashboard": "→ رجوع للوحة التحكم",
    "Home": "الرئيسية", "Orders": "الطلبات", "Cart": "السلة", "Cart (": "السلة (", "Cart:": "السلة:", "Account": "حسابي", "Log in": "تسجيل الدخول",
    "Log out": "تسجيل الخروج", "Dark mode": "الوضع الداكن", "View invoice": "عرض الفاتورة", "Export order history (PDF)": "تصدير سجل الطلبات (PDF)", "Print / Save as PDF": "طباعة / حفظ PDF", "Close": "إغلاق", "Invoice": "فاتورة", "Order history": "سجل الطلبات", "From": "من", "Billed to": "الفاتورة باسم", "Order": "الطلب", "Item": "المنتج", "Qty": "الكمية", "Price": "السعر", "Subtotal": "المجموع الفرعي", "Delivery fee": "رسوم التوصيل", "Total spent": "إجمالي المصروفات", "Date": "التاريخ", "Shop": "المحل", "Type": "النوع", "Status": "الحالة", "Thank you for ordering from Le'Aglak.": "شكراً لطلبك من لأجلك.", "No orders to export yet.": "مفيش طلبات للتصدير لسه.", "Choose Save as PDF in the print window.": "اختار «حفظ كـ PDF» من نافذة الطباعة.", "Chat": "الشات", "About": "عن الموقع", "Notifications": "الإشعارات", "My shop & competitors": "محلي والمنافسين",
    "items · EGP": "منتجات · جنيه", "View cart": "عرض السلة", "Save": "حفظ", "Saved": "تم الحفظ", "Saved.": "تم الحفظ.", "Send": "إرسال", "Cancel": "إلغاء",
    "Edit": "تعديل", "Delete": "حذف", "Hide": "إخفاء", "Show": "إظهار", "Add": "إضافة", "Remove": "إزالة", "Reply": "رد", "Apply": "تطبيق",
    "Name": "الاسم", "Email": "الإيميل", "Phone": "التليفون", "Password": "كلمة السر", "Full name": "الاسم بالكامل", "Category": "القسم",
    "Description": "الوصف", "Photo": "الصورة", "Total": "الإجمالي", "Discount": "الخصم", "Items": "المنتجات", "Payment": "الدفع", "Delivery": "توصيل",
    "delivery": "توصيل", "pickup": "استلام", "Pick-up": "استلام", "Pick-up available": "الاستلام متاح", "Closed": "مغلق", "Open": "مفتوح",
    "New": "جديد", "eco": "صديق للبيئة", "hidden": "مخفي", "live": "ظاهر", "waiting": "في الانتظار", "Yours": "طلبك", "Done": "تم", "All": "الكل",
    "Eco packaging": "تغليف صديق للبيئة", "Eco rewards": "مكافآت البيئة", "Party": "حفلات", "Support": "الدعم", "Shops": "المحلات",
    "Products": "المنتجات", "Reviews": "التقييمات", "Messages": "الرسائل", "Details": "البيانات", "Vehicle": "المركبة",
    "Browse shops": "تصفح المحلات", "Browse businesses": "تصفح الأنشطة", "Browse other shops": "تصفح محلات تانية", "Browse bakers": "تصفح الحلوانية",
    "Browse decorators": "تصفح المُزيّنين", "Start shopping": "ابدأ التسوق", "Show more shops": "اعرض محلات أكتر", "Visit shop": "زيارة المحل",
    "Open chat": "افتح الشات", "Continue": "كمل", "Login": "دخول", "Welcome": "أهلاً", "Welcome!": "أهلاً بيك!", "Chatbot": "الشات بوت",
    "Reset": "إعادة تعيين", "RESET": "استعادة", "LOG IN": "تسجيل الدخول", "CUSTOMER": "عميل", "DELIVERY PARTNER": "شريك توصيل",
    "BUSINESS OWNER": "صاحب نشاط", "NEW PASSWORD": "كلمة سر جديدة",

    /* page titles */
    "Welcome back": "أهلاً بعودتك", "Create your account": "اعمل حسابك", "Join as a courier": "انضم كمندوب توصيل", "Open your business": "افتح نشاطك",
    "Forgot password": "نسيت كلمة السر", "Choose a new password": "اختار كلمة سر جديدة",
    "Party · Le'Aglak": "حفلات · " + BRAND, "About Le'Aglak · Le'Aglak": "عن " + BRAND + " · " + BRAND, "Admin · Le'Aglak": "الإدارة · " + BRAND,
    "Business · Le'Aglak": "نشاط · " + BRAND, "Your cart · Le'Aglak": "سلتك · " + BRAND, "Shops · Le'Aglak": "المحلات · " + BRAND,
    "Chat · Le'Aglak": "الشات · " + BRAND, "Courier dashboard · Le'Aglak": "لوحة المندوب · " + BRAND, "Notifications · Le'Aglak": "الإشعارات · " + BRAND,
    "Your orders · Le'Aglak": "طلباتك · " + BRAND, "Owner dashboard · Le'Aglak": "لوحة الأونر · " + BRAND,
    "My shop & competitors · Le'Aglak": "محلي والمنافسين · " + BRAND, "My account · Le'Aglak": "حسابي · " + BRAND, "Home businesses, delivered": "أنشطة منزلية، لحد باب بيتك",

    /* welcome + auth */
    "Join Le'Aglak today": "انضم لـ" + BRAND + " النهارده", "Choose how you want to continue.": "اختار هتكمل إزاي.", "Customer": "عميل", "Business Owner": "صاحب نشاط",
    "Delivery Partner": "شريك توصيل", "Browse home businesses, order, and earn free delivery.": "تصفح الأنشطة المنزلية، اطلب، واكسب توصيل مجاني.",
    "Add your products and accept or reject orders.": "ضيف منتجاتك واقبل أو ارفض الطلبات.", "Deliver nearby orders and earn money.": "وصّل الطلبات القريبة منك واكسب فلوس.",
    "Need help?": "محتاج مساعدة؟", "Shop small,": "اشتري من الصغيرين،", "eat fresh.": "وكُل طازة.", "Discover home businesses near you": "اكتشف الأنشطة المنزلية القريبة منك",
    "Chat with owners directly": "كلّم أصحاب المحلات مباشرة", "Earn free delivery with eco items": "اكسب توصيل مجاني بالمنتجات الصديقة للبيئة",
    "At least 8 characters": "8 حروف على الأقل", "Create account": "إنشاء الحساب", "Already have an account?": "عندك حساب؟", "Deliver": "وصّل", "and earn.": "واكسب.",
    "Use the vehicle you already have": "استخدم المركبة اللي عندك", "Get orders close to you": "استلم طلبات قريبة منك", "Work on your own schedule": "اشتغل في المواعيد اللي تناسبك",
    "Bicycle": "عجلة", "E-bike": "عجلة كهربا", "Scooter": "سكوتر", "Motorcycle": "موتوسيكل", "Car": "عربية",
    "Good to": "حلو إننا", "see you again.": "نشوفك تاني.", "Track your orders": "تابع طلباتك", "Chat with owners": "كلّم أصحاب المحلات", "Collect eco rewards": "اجمع مكافآت البيئة",
    "Forgot your password?": "نسيت كلمة السر؟", "New here?": "جديد هنا؟", "Create an account": "اعمل حساب", "Grow your": "كبّر", "home business.": "نشاطك المنزلي.",
    "Open your shop in minutes": "افتح محلك في دقايق", "Accept orders from nearby customers": "استقبل طلبات من عملاء قريبين", "Reach more people without a store": "وصّل لناس أكتر من غير محل",
    "Business name": "اسم النشاط", "e.g. Dina's Cookies": "مثلاً: كوكيز دينا", "Business address": "عنوان النشاط", "Bakery": "مخبوزات", "Handmade": "هاند ميد", "Gifts": "هدايا",
    "Plants": "نباتات", "Cakes": "تورتات", "Dresses": "فساتين", "Decor": "ديكور", "Other": "أخرى", "I allow pick-up from my place": "أسمح للعميل يستلم من عندي",
    "Forgot your": "نسيت", "password?": "كلمة السر؟", "Reset your password": "إعادة تعيين كلمة السر",
    "Enter your email and we will send you a link. · اكتب إيميلك وهنبعتلك رابط.": "اكتب إيميلك وهنبعتلك رابط.", "Send reset link": "ابعت رابط الاستعادة", "Back to log in": "رجوع لتسجيل الدخول",
    "If this email has an account, a reset link is on its way. Check your inbox (and spam). The link works for 1 hour.": "لو الإيميل ده عليه حساب، الرابط في الطريق ليك. شوف الوارد (والسبام). الرابط شغال لمدة ساعة.",
    "Choose a": "اختار", "new password.": "كلمة سر جديدة.", "New password (8 characters or more)": "كلمة السر الجديدة (8 حروف أو أكتر)", "Repeat it": "اكتبها تاني", "Save password": "احفظ كلمة السر",
    "Ask for a new link": "اطلب رابط جديد", "The two passwords are not the same": "كلمتين السر مش زي بعض", "Done! Your password was changed. Taking you to log in...": "تمام! كلمة السر اتغيرت. هنوديك لتسجيل الدخول...",

    /* home */
    "Treats, gifts and handmade finds from your neighbours": "حلويات وهدايا ومنتجات هاند ميد من جيرانك", "Order cookies, crafts and party essentials from home businesses near you. Delivery or pick-up, your choice.": "اطلب كوكيز وأشغال يدوية ومستلزمات حفلات من أنشطة منزلية قريبة منك. توصيل أو استلام، إنت تختار.",
    "Search shops or products, e.g. cookies, candle, Giza": "دوّر على محلات أو منتجات، مثلاً: كوكيز، شمعة، الجيزة", "Default order": "الترتيب الافتراضي", "Top rated": "الأعلى تقييماً", "Lowest price": "الأقل سعراً", "Newest": "الأحدث",
    "🚴 Delivery from EGP 15": "🚴 التوصيل من 15 جنيه", "♻️ Eco rewards": "♻️ مكافآت البيئة", "🏠 Pick-up available": "🏠 الاستلام متاح", "Order on the way": "طلبك في الطريق", "● Live": "● مباشر",
    "Received": "تم الاستلام", "Preparing": "بيتحضّر", "On the way": "في الطريق", "Delivered": "تم التوصيل", "Ready for pick-up": "جاهز للاستلام", "Picked up": "تم الاستلام من المحل",
    "Free delivery unlocked!": "التوصيل المجاني اتفعّل!", "Fresh from home kitchens": "طازة من مطابخ البيوت", "Handmade with care": "مصنوع بإيد وحب", "Eco packaging rewards": "مكافآت التغليف الصديق للبيئة",
    "Free delivery after 5 eco items": "توصيل مجاني بعد 5 منتجات صديقة للبيئة", "♥ Saved": "♥ المحفوظ", "Businesses near you": "أنشطة قريبة منك", "Five-star favourites": "المفضلين بخمس نجوم",
    "The shops customers rate highest. Tap a card to flip it.": "المحلات اللي العملاء قيّموها أعلى تقييم. اضغط على الكارت عشان تقلبه.", "How it works": "ازاي بيشتغل", "From a neighbour's kitchen to your door in three steps.": "من مطبخ جارك لباب بيتك في ثلات خطوات.",
    "Find a shop": "لاقي محل", "Search by product, city or category and compare ratings.": "دوّر بالمنتج أو المدينة أو القسم وقارن التقييمات.", "Place your order": "اعمل طلبك", "Pick delivery or pick-up and pay the way you prefer.": "اختار توصيل أو استلام وادفع بالطريقة اللي تريحك.",
    "Enjoy it fresh": "استمتع بيه طازة", "Track the order and rate the shop when it arrives.": "تابع الطلب وقيّم المحل لما يوصلك.", "Collect 5 eco items, get free delivery": "اجمع 5 منتجات صديقة للبيئة واحصل على توصيل مجاني",
    "Choose products with recycled or reusable packaging and we cover your next delivery.": "اختار منتجات بتغليف معاد تدويره أو قابل لإعادة الاستخدام وإحنا بندفع توصيلتك الجاية.",
    "Party Corner": "ركن الحفلات", "Dresses, cakes and decor": "فساتين وتورتات وديكور", "near you": "قريبة منك", "Tap to flip": "اضغط للقلب", "Items from": "المنتجات من", "· Items from": "· المنتجات من", "Delivery from": "التوصيل من",
    "Closed right now": "مغلق دلوقتي", "You have not saved any shop yet. Tap the heart on a shop.": "لسه محفظتش أي محل. اضغط على القلب في أي محل.", "Nothing matches your search. Try another word.": "مفيش نتايج مطابقة. جرّب كلمة تانية.",

    /* party + category */
    "What do you need for your party?": "محتاج إيه لحفلتك؟", "Dress Rental": "إيجار فساتين", "Rent dresses for weddings, proms and parties from shops near you.": "استأجر فساتين للأفراح والحفلات من محلات قريبة منك.",
    "Custom Cakes": "تورتات حسب الطلب", "Order a cake made your way from home bakers.": "اطلب تورتة على ذوقك من حلوانية البيوت.", "Party Decoration": "ديكور الحفلات", "Find people who decorate and set up your place.": "لاقي ناس تزيّن وتجهّز مكانك.",
    "Home bakers who make cakes your way": "حلوانية بيعملوا التورت على ذوقك", "Rent dresses for weddings, proms and parties": "إيجار فساتين للأفراح والحفلات", "People who decorate and set up your place": "ناس بتزيّن وتجهّز مكانك", "No shops here yet.": "مفيش محلات هنا لسه.",

    /* about */
    "About Le'Aglak": "عن " + BRAND, "A marketplace for small and home businesses.": "سوق للأنشطة الصغيرة والمنزلية.", "Our idea": "فكرتنا",
    "Le'Aglak helps home and small businesses reach more customers without a shop. Owners add their products with photos, prices and descriptions. Customers browse, add to the cart and order.": BRAND + " بتساعد الأنشطة المنزلية والصغيرة توصل لعملاء أكتر من غير محل. الأونر بيضيف منتجاته بالصور والأسعار والوصف، والعميل بيتصفح ويضيف للسلة ويطلب.",
    "Delivery or pick-up": "توصيل أو استلام", "Each owner decides whether customers can collect orders from their place. If not, customers see delivery only.": "كل أونر بيقرر إذا كان العميل يقدر يستلم من عنده. لو لأ، العميل بيشوف التوصيل بس.",
    "Products and packaging that can be recycled or reused carry a green tag. Collect 5 eco items and get free delivery.": "المنتجات والتغليف اللي ينفع يتعاد تدويره أو استخدامه عليها علامة خضرا. اجمع 5 منتجات صديقة للبيئة واحصل على توصيل مجاني.",
    "Right vehicle for each order": "المركبة المناسبة لكل طلب", "Bicycle, e-bike, scooter, motorcycle or car, chosen by distance and order size, so short trips cost less and use less fuel.": "عجلة أو عجلة كهربا أو سكوتر أو موتوسيكل أو عربية، بتتحدد حسب المسافة وحجم الطلب، فالمشاوير القصيرة تكلّف أقل وتستهلك وقود أقل.",
    "Recycled packaging": "تغليف معاد تدويره", "Businesses use recycled paper and cardboard wherever possible, so sustainability is part of the business, not only the app.": "الأنشطة بتستخدم ورق وكرتون معاد تدويره قدر الإمكان، فالاستدامة جزء من الشغل مش بس من التطبيق.",
    "Use the assistant for quick questions, or chat with the owner directly.": "استخدم المساعد للأسئلة السريعة، أو كلّم الأونر مباشرة.",

    /* business page */
    "Chat with owner": "كلّم الأونر", "Ask the bot": "اسأل الشات بوت", "♡ Save shop": "♡ احفظ المحل", "Not found": "مش موجود", "This shop is closed right now": "المحل ده مقفول دلوقتي",
    "Please come back later. You can browse other shops in the meantime.": "ارجع في وقت تاني. تقدر تتصفح محلات تانية لحد ما يفتح.", "No reviews yet": "مفيش تقييمات لسه",
    "Closed (customers cannot see your products)": "مغلق (العملاء مش شايفين منتجاتك)", "No products yet.": "مفيش منتجات لسه.", "No reviews yet. After your order is delivered you can rate it from the Orders page.": "مفيش تقييمات لسه. بعد ما طلبك يوصل تقدر تقيّمه من صفحة الطلبات.",

    /* cart */
    "Your cart": "سلتك", "Review your items, choose delivery or pick-up, and place the order.": "راجع منتجاتك، اختار توصيل أو استلام، وأكّد الطلب.", "Your cart is empty.": "سلتك فاضية.", "Checkout": "إتمام الطلب",
    "This business does not allow pick-up.": "النشاط ده مش بيسمح بالاستلام.", "Delivery address": "عنوان التوصيل", "Street, building, floor": "الشارع، العمارة، الدور", "Use my location for an exact fee": "استخدم موقعي لتحديد الرسوم بدقة",
    "Distance from the business": "المسافة من النشاط", "Under 2 km": "أقل من 2 كم", "2 to 4 km": "من 2 لـ 4 كم", "4 to 6 km": "من 4 لـ 6 كم", "6 to 10 km": "من 6 لـ 10 كم", "More than 10 km": "أكتر من 10 كم",
    "If you share your location and the shop has set theirs, the server works the distance out itself.": "لو شاركت موقعك والمحل حدد موقعه، السيرفر هيحسب المسافة لوحده.", "Use my free delivery reward": "استخدم مكافأة التوصيل المجاني",
    "Phone (the shop and courier may call you)": "التليفون (المحل والمندوب ممكن يتصلوا بيك)", "Cash on delivery / pick-up": "كاش عند الاستلام", "Mobile wallet": "محفظة إلكترونية", "Card": "كارت", "Promo code": "كود الخصم",
    "e.g. WELCOME10": "مثلاً: WELCOME10", "Place order": "تأكيد الطلب", "Your browser cannot share a location.": "المتصفح مش بيدعم مشاركة الموقع.", "Looking for you…": "بندوّر على موقعك…", "Location saved for this order.": "تم حفظ الموقع للطلب ده.",
    "Could not get your location. Choose the distance below instead.": "معرفناش نحدد موقعك. اختار المسافة من تحت.", "You can order at most 20 of the same item.": "تقدر تطلب 20 قطعة بالكتير من نفس المنتج.", "Please enter your delivery address.": "من فضلك اكتب عنوان التوصيل.",
    "Please enter your phone number.": "من فضلك اكتب رقم تليفونك.", "Courier vehicle:": "مركبة التوصيل:", "Less": "أقل", "More": "أكتر",

    /* chat */
    "Ask the assistant, or message the business owner directly.": "اسأل المساعد، أو ابعت رسالة لصاحب النشاط مباشرة.", "Assistant": "المساعد", "Track my order": "تتبع طلبي", "Cakes under 400": "تورتات تحت 400", "Type your message": "اكتب رسالتك",
    "Hi! أهلاً بيك! Ask me about orders, delivery, pick-up, products and prices.": "أهلاً بيك! اسألني عن الطلبات والتوصيل والاستلام والمنتجات والأسعار.", "Open \"Chat with owner\" from a business page or from your orders page.": "افتح \"كلّم الأونر\" من صفحة النشاط أو من صفحة طلباتك.",
    "Send a message to the owner. They will reply here.": "ابعت رسالة للأونر. هيرد عليك هنا.", "Sorry, something went wrong. Please try again. / حصلت مشكلة، جرّب تاني.": "حصلت مشكلة، جرّب تاني.", "Choose a business first (use \"Chat with owner\" on its page).": "اختار نشاط الأول (استخدم \"كلّم الأونر\" في صفحته).",

    /* courier */
    "Courier dashboard": "لوحة المندوب", "Pick up ready orders and deliver them.": "استلم الطلبات الجاهزة ووصّلها.", "Orders ready for delivery": "طلبات جاهزة للتوصيل", "Your vehicle": "مركبتك", "You only see orders that fit your vehicle.": "بتشوف بس الطلبات المناسبة لمركبتك.",
    "Your earnings": "أرباحك", "Customer:": "العميل:", "no phone": "مفيش رقم", "Give back": "رجّعه", "Take order": "خد الطلب", "The customer's address and phone show after you take it.": "عنوان العميل ورقمه بيظهروا بعد ما تاخد الطلب.",
    "No orders waiting for you right now.": "مفيش طلبات مستنياك دلوقتي.", "Give this order back so another courier can take it?": "ترجّع الطلب ده عشان مندوب تاني ياخده؟",

    /* notifications + orders */
    "New orders, order updates, messages and reviews.": "طلبات جديدة، تحديثات الطلبات، رسائل وتقييمات.", "Nothing yet. You will see updates here.": "مفيش حاجة لسه. هتشوف التحديثات هنا.", "Your orders": "طلباتك",
    "Follow each order from the kitchen to your door, then rate it.": "تابع كل طلب من المطبخ لحد بابك، وبعدين قيّمه.", "Thanks, you rated this order": "شكراً، قيّمت الطلب ده", "Rate this order": "قيّم الطلب", "How was it?": "كان عامل إزاي؟",
    "Write a few words (optional)": "اكتب كلمتين (اختياري)", "Send review": "ابعت التقييم", "Tap the stars first.": "اضغط على النجوم الأول.", "Thank you for your review!": "شكراً على تقييمك!", "Cancel this order?": "تلغي الطلب ده؟", "Order cancelled.": "تم إلغاء الطلب.",
    "Cancelled by you": "لغيته إنت", "Rejected or cancelled by the shop": "اترفض أو اتلغى من المحل", "Cancel order": "إلغاء الطلب", "No orders yet.": "مفيش طلبات لسه.",

    /* owner dashboard */
    "Owner dashboard": "لوحة الأونر", "Manage orders, products, promo codes and see how your shop is doing.": "إدارة الطلبات والمنتجات وأكواد الخصم، وتابع أداء محلك.", "Your shop is waiting for approval.": "محلك مستني الموافقة.",
    "You can add products and set up your shop now. Customers will see it after the team approves it.": "تقدر تضيف منتجات وتجهّز محلك دلوقتي. العملاء هيشوفوه بعد ما الفريق يوافق عليه.", "Shop status": "حالة المحل",
    "Closed shops are greyed out and customers cannot open them or order.": "المحلات المقفولة بتظهر باهتة والعملاء مش بيقدروا يفتحوها أو يطلبوا منها.", "See my shop & competitors": "شوف محلي والمنافسين", "Sales, last 7 days": "المبيعات، آخر 7 أيام",
    "Best sellers": "الأكتر مبيعاً", "Incoming orders": "الطلبات الواردة", "Reply to the customer": "رد على العميل", "Add a product": "إضافة منتج", "Price (EGP)": "السعر (جنيه)", "Packaging": "التغليف", "Recycled paper": "ورق معاد تدويره",
    "Cardboard box": "علبة كرتون", "Reusable container": "علبة قابلة لإعادة الاستخدام", "Plastic (not eco)": "بلاستيك (مش صديق للبيئة)", "Save product": "حفظ المنتج", "Cancel edit": "إلغاء التعديل", "Want to see how your products look to customers?": "عايز تشوف منتجاتك بتظهر للعملاء إزاي؟",
    "Open \"My shop & competitors\"": "افتح \"محلي والمنافسين\"", "Promo codes": "أكواد الخصم", "CODE": "الكود", "% off": "% خصم", "Maximum uses (optional)": "أقصى عدد استخدامات (اختياري)", "Create code": "إنشاء كود", "Shop settings": "إعدادات المحل",
    "Allow customers to pick up from my place": "اسمح للعملاء بالاستلام من عندي", "Opening hours": "مواعيد العمل", "e.g. 10 AM to 8 PM": "مثلاً: من 10 ص لـ 8 م", "Maximum orders per day": "أقصى عدد طلبات في اليوم", "Set my shop location (for exact delivery fees)": "حدد موقع محلي (لحساب رسوم التوصيل بدقة)",
    "Save settings": "حفظ الإعدادات", "Accept": "قبول", "Reject": "رفض", "Ready for courier": "جاهز للمندوب", "Customer picked up": "العميل استلم", "Courier is on the way": "المندوب في الطريق", "Waiting for courier": "في انتظار مندوب",
    "Cancelled by customer": "اتلغى من العميل", "Rejected": "مرفوض", "Cancel this order? The customer will be told.": "تلغي الطلب ده؟ العميل هيتبلّغ.", "No messages yet.": "مفيش رسائل لسه.",
    "No customer has written to you yet.": "مفيش عميل كلمك لسه.", "Waiting for you": "مستنيك", "Completed": "مكتملة", "Revenue": "الإيرادات", "Rating": "التقييم", "No reviews": "مفيش تقييمات", "Nothing sold yet.": "لسه مفيش مبيعات.",
    "Turn off": "إيقاف", "Turn on": "تشغيل", "No codes yet.": "مفيش أكواد لسه.", "Promo code created.": "تم إنشاء كود الخصم.", "No reviews yet.": "مفيش تقييمات لسه.", "Edit product (leave the photo empty to keep it)": "تعديل المنتج (سيب الصورة فاضية عشان تفضل زي ما هي)",
    "Add a name and a price.": "اكتب اسم وسعر.", "Delete this product?": "تمسح المنتج ده؟", "Your shop is OPEN": "محلك مفتوح", "Your shop is CLOSED": "محلك مقفول", "Close my shop": "اقفل محلي", "Open my shop": "افتح محلي",
    "Close your shop? Customers will not be able to open it or place new orders.": "تقفل محلك؟ العملاء مش هيقدروا يفتحوه أو يعملوا طلبات جديدة.", "Your shop is open.": "محلك اتفتح.", "Your shop is closed.": "محلك اتقفل.", "Location captured. Press Save settings.": "تم تحديد الموقع. اضغط حفظ الإعدادات.",
    "Could not get your location.": "معرفناش نحدد موقعك.", "Shop location is set.": "موقع المحل متحدد.", "Reply to": "الرد على", "Delete this review?": "تمسح التقييم ده؟", "Password changed.": "تم تغيير كلمة السر.",

    /* owner shop */
    "See your shop the way customers see it, and look at other shops in your category.": "شوف محلك زي ما العملاء بيشوفوه، وبص على المحلات التانية في قسمك.", "My shop": "محلي", "Competitors": "المنافسين", "My products": "منتجاتي",
    "Waiting for approval": "في انتظار الموافقة", "Open my shop page": "افتح صفحة محلي", "Edit products": "تعديل المنتجات", "Hidden from customers": "مخفي عن العملاء", "You have not added any products yet.": "لسه مضفتش أي منتجات.", "Add your first product": "ضيف أول منتج",
    "Open shop page": "افتح صفحة المحل", "Average product price here:": "متوسط سعر المنتجات هنا:", "· yours:": "· عندك:", "Average rating:": "متوسط التقييم:",

    /* profile + admin */
    "My account": "حسابي", "Change password": "تغيير كلمة السر", "Current password": "كلمة السر الحالية", "New password (8 or more characters)": "كلمة السر الجديدة (8 حروف أو أكتر)", "Your other devices will be logged out.": "الأجهزة التانية هتتسجل خروجها.",
    "Delete my account": "مسح حسابي", "Your name, email and phone are removed. This cannot be undone. You need to finish or cancel your active orders first.": "اسمك وإيميلك ورقمك هيتمسحوا. ومينفعش نرجّعهم. لازم تخلّص أو تلغي طلباتك الشغالة الأول.",
    "Your password": "كلمة السر بتاعتك", "Delete your account for good?": "تمسح حسابك نهائياً؟", "Admin": "الإدارة", "Approve new shops and keep reviews clean.": "وافق على المحلات الجديدة وراجع التقييمات.", "Latest reviews": "آخر التقييمات",
    "Customers": "العملاء", "Owners": "الأونرز", "Couriers": "المندوبين", "Live shops": "المحلات الظاهرة", "Waiting approval": "في انتظار الموافقة", "Active orders": "الطلبات الشغالة", "No shops yet.": "مفيش محلات لسه.", "Approve": "موافقة",

    /* footer + buttons */
    "Dashboard": "لوحة التحكم", "Deliveries": "التوصيلات", "My orders": "طلباتي", "Help and chat": "المساعدة والشات", "Sell on Le'Aglak": "بيع على " + BRAND, "Deliver with us": "اشتغل معانا كمندوب",
    "A marketplace for home and small businesses.": "سوق للأنشطة المنزلية والصغيرة.", "© Le'Aglak. Made for local makers.": "© " + BRAND + ". صُنع لصنّاع منطقتنا.",
    "Show password": "إظهار كلمة السر", "Hide password": "إخفاء كلمة السر",
    "Closed shops": "المحلات المقفولة", "Save this shop": "احفظ المحل ده",

    /* weekdays (sales chart) */
    "Mon": "اثنين", "Tue": "ثلاثاء", "Wed": "أربعاء", "Thu": "خميس", "Fri": "جمعة", "Sat": "سبت", "Sun": "أحد",
    "Just now": "دلوقتي",

    /* pay + errors from the server */
    "Something went wrong": "حصلت مشكلة", "Please log in": "من فضلك سجّل دخول", "Wrong email or password": "الإيميل أو كلمة السر غلط", "This email is already registered": "الإيميل ده متسجل قبل كده",
    "Too many tries. Please wait a few minutes and try again.": "محاولات كتير. استنى كام دقيقة وجرّب تاني.", "Request too large": "الطلب كبير أوي", "Could not save the photo": "معرفناش نحفظ الصورة",
    "A product in your cart is no longer available": "منتج في سلتك مبقاش متاح", "Admin accounts cannot be deleted here": "حسابات الإدارة مينفعش تتمسح من هنا", "Choose 1 to 5 stars": "اختار من 1 لـ 5 نجوم", "Choose a role": "اختار نوع الحساب",
    "Choose a vehicle": "اختار مركبة", "Choose delivery or pick-up": "اختار توصيل أو استلام", "Enter a phone number so the shop and courier can reach you": "اكتب رقم تليفون عشان المحل والمندوب يوصلولك", "Enter a valid email": "اكتب إيميل صحيح",
    "Enter a valid phone number": "اكتب رقم تليفون صحيح", "Finish or cancel your active orders first": "خلّص أو ألغي طلباتك الشغالة الأول", "Invalid JSON": "بيانات غير صحيحة", "Location is not valid": "الموقع غير صحيح", "Nothing to change": "مفيش حاجة تتغير",
    "Password must be 8 to 100 characters": "كلمة السر لازم تكون من 8 لـ 100 حرف", "Photo is too big (max 1.5 MB)": "الصورة كبيرة (الحد الأقصى 1.5 ميجا)", "Photo must be a PNG, JPG, WEBP or GIF image": "الصورة لازم تكون PNG أو JPG أو WEBP أو GIF",
    "Price must be a whole number of at least 1 EGP": "السعر لازم يكون رقم صحيح 1 جنيه على الأقل", "Send JSON": "ابعت بيانات صحيحة", "The discount must be between 1 and 90 percent": "الخصم لازم يكون بين 1% و90%", "This customer has not contacted your business": "العميل ده لسه مكلمش نشاطك",
    "This file is not a real image": "الملف ده مش صورة حقيقية", "This link is not valid any more. Ask for a new one.": "الرابط ده مبقاش شغال. اطلب رابط جديد.", "This order cannot move to that status": "الطلب ده مينفعش يتحول للحالة دي",
    "This promo code is not valid": "كود الخصم ده مش صالح", "Use at least 3 letters or numbers in the code": "استخدم 3 حروف أو أرقام على الأقل في الكود", "Wrong password": "كلمة السر غلط", "You already used this promo code": "إنت استخدمت كود الخصم ده قبل كده",
    "You can only deliver orders you took": "تقدر توصّل بس الطلبات اللي خدتها", "You can only give back an order you took": "تقدر ترجّع بس الطلب اللي خدته", "You can rate an order after it is delivered": "تقدر تقيّم الطلب بعد ما يتوصّل", "Your cart is empty": "سلتك فاضية",
    "Your current password is wrong": "كلمة السر الحالية غلط", "Your vehicle is too small for this order": "مركبتك صغيرة على الطلب ده", "The shop already accepted this order. Please chat with the owner to cancel it.": "المحل وافق على الطلب بالفعل. كلّم الأونر عشان تلغيه.",
    "This order is no longer available": "الطلب ده مبقاش متاح", "You already have this code": "الكود ده عندك بالفعل", "You already rated this order": "إنت قيّمت الطلب ده قبل كده",
    "Your cart has items from another business. Start a new cart?": "سلتك فيها منتجات من نشاط تاني. تبدأ سلة جديدة؟"
  };

  /* ---------- helpers for the patterns ---------- */
  function T(x) { x = String(x == null ? '' : x).trim(); return D[x] !== undefined ? D[x] : x; }
  var STATUS = { 'was moved back to received': 'اترجع لمرحلة الاستلام', 'is being prepared again': 'بيتحضّر تاني', 'was cancelled': 'اتلغى', 'was cancelled by the shop': 'اتلغى من المحل', 'was rejected by the shop': 'اترفض من المحل', 'is being prepared': 'بيتحضّر', 'is ready for pick-up': 'جاهز للاستلام',
    'is ready and waits for a courier': 'جاهز وبيستنى مندوب', 'was picked up': 'اتسلّم', 'was delivered': 'اتوصّل' };

  /* texts with numbers or names inside: [regex, function(match) -> Arabic] */
  var PAT = [
    [/^Stage: (.+)$/, function (m) { return 'المرحلة: ' + T(m[1]); }],
    [/^(.+) is in (.+) and cannot deliver to (.+)\.( Choose pick-up instead\.)?$/, function (m) { return m[1] + ' في ' + T(m[2]) + ' ومبيوصّلش لـ' + T(m[3]) + '.' + (m[4] ? ' اختار الاستلام بنفسك بدل كده.' : ''); }],
    [/^(\d+) more eco items for free delivery$/, function (m) { return 'باقي ' + m[1] + ' من المنتجات الصديقة للبيئة للتوصيل المجاني'; }],
    [/^(\d+) of (\d+) items collected$/, function (m) { return 'تم جمع ' + m[1] + ' من ' + m[2] + ' منتجات'; }],
    [/^(\d+) business(?:es)? near you$/, function (m) { return m[1] + ' نشاط قريب منك'; }],
    [/^\(?(\d+) reviews?\)?$/, function (m) { return m[0].charAt(0) === '(' ? '(' + m[1] + ' تقييم)' : m[1] + ' تقييم'; }],
    [/^(\d+) min ago$/, function (m) { return 'من ' + m[1] + ' دقيقة'; }],
    [/^(\d+) h ago$/, function (m) { return 'من ' + m[1] + ' ساعة'; }],
    [/^(\d+) deliveries completed$/, function (m) { return m[1] + ' توصيلة مكتملة'; }],
    [/^(\d+) sold$/, function (m) { return 'اتباع ' + m[1]; }],
    [/^Used (\d+)(?: of (\d+))? times$/, function (m) { return 'اتستخدم ' + m[1] + (m[2] ? ' من ' + m[2] : '') + ' مرة'; }],
    [/^(\d+)% off applied\.$/, function (m) { return 'تم تطبيق خصم ' + m[1] + '%.'; }],
    [/^(\d+)% off$/, function (m) { return m[1] + '% خصم'; }],
    [/^This order adds (\d+) eco item\(s\) toward free delivery\.$/, function (m) { return 'الطلب ده بيضيف ' + m[1] + ' منتج صديق للبيئة ناحية التوصيل المجاني.'; }],
    [/^(\d+) products? visible to customers(?: · (\d+) hidden)?\.$/, function (m) { return m[1] + ' منتج ظاهر للعملاء' + (m[2] ? ' · ' + m[2] + ' مخفي' : '') + '.'; }],
    [/^(\d+) other shops? in (.+)$/, function (m) { return m[1] + ' محل تاني في ' + T(m[2]); }],
    [/^No other shops in "(.+)" yet\. You are the first one here!$/, function (m) { return 'مفيش محلات تانية في "' + T(m[1]) + '" لسه. إنت أول واحد هنا!'; }],
    [/^Courier vehicle: (.+?) \(EGP (\d+)\)( · final fee is set by the server from your location)?$/, function (m) { return 'مركبة التوصيل: ' + T(m[1]) + ' (' + m[2] + ' جنيه)' + (m[3] ? ' · الرسوم النهائية بيحددها السيرفر من موقعك' : ''); }],
    [/^Collect EGP ([\d.]+) cash$/, function (m) { return 'حصّل ' + m[1] + ' جنيه كاش'; }],
    [/^you earn EGP ([\d.]+)$/, function (m) { return 'هتكسب ' + m[1] + ' جنيه'; }],
    [/^~([\d.]+) km$/, function (m) { return '~' + m[1] + ' كم'; }],
    [/^(.+) order$/, function (m) { var v = T(m[1]); return v !== m[1] ? 'طلب ' + v : null; }],
    [/^From EGP ([\d.]+)$/, function (m) { return 'من ' + m[1] + ' جنيه'; }],
    [/^EGP ([\d.]+) each$/, function (m) { return m[1] + ' جنيه للقطعة'; }],
    [/^Delivery by (.+)$/, function (m) { return 'توصيل بواسطة ' + T(m[1]); }],
    [/^Paid: (.+)$/, function (m) { return 'تم الدفع: ' + T(m[1]); }],
    /* notifications (they are saved in English by the server) */
    [/^New order #(\d+) · EGP ([\d.]+)$/, function (m) { return 'طلب جديد #' + m[1] + ' · ' + m[2] + ' جنيه'; }],
    [/^Order #(\d+) was cancelled by the customer$/, function (m) { return 'الطلب #' + m[1] + ' اتلغى من العميل'; }],
    [/^Your order #(\d+) (.+)$/, function (m) { return STATUS[m[2]] ? 'طلبك #' + m[1] + ' ' + STATUS[m[2]] : (m[2] === 'was delivered. Tell others how it was: rate it!' ? 'طلبك #' + m[1] + ' اتوصّل. قول للناس كان عامل إزاي: قيّمه!' : null); }],
    [/^A courier picked up your order #(\d+) and is on the way$/, function (m) { return 'مندوب استلم طلبك #' + m[1] + ' وهو في الطريق'; }],
    [/^Courier (.+) took order #(\d+)$/, function (m) { return 'المندوب ' + m[1] + ' خد الطلب #' + m[2]; }],
    [/^The courier gave order #(\d+) back\. Waiting for another courier\.$/, function (m) { return 'المندوب رجّع الطلب #' + m[1] + '. في انتظار مندوب تاني.'; }],
    [/^Order #(\d+) was delivered$/, function (m) { return 'الطلب #' + m[1] + ' اتوصّل'; }],
    [/^(.+) sent you a message$/, function (m) { return m[1] + ' بعتلك رسالة'; }],
    [/^(.+) replied to your message$/, function (m) { return m[1] + ' رد على رسالتك'; }],
    [/^(.+) rated order #(\d+): (\d+) stars$/, function (m) { return m[1] + ' قيّم الطلب #' + m[2] + ': ' + m[3] + ' نجوم'; }],
    [/^(.+) replied to your review$/, function (m) { return m[1] + ' رد على تقييمك'; }],
    [/^(.+) was approved\. Customers can see your shop now\.$/, function (m) { return 'تمت الموافقة على ' + m[1] + '. العملاء بيشوفوا محلك دلوقتي.'; }],
    [/^(.+) was hidden by the team\.$/, function (m) { return m[1] + ' اتخفّى بواسطة الفريق.'; }],
    [/^No courier took order #(\d+) yet\. You can wait, or cancel it from your dashboard\.$/, function (m) { return 'مفيش مندوب خد الطلب #' + m[1] + ' لسه. تقدر تستنى، أو تلغيه من لوحة التحكم.'; }],
    [/^This page is for (.+)$/, function (m) { return 'الصفحة دي لـ ' + T(m[1]); }]
  ];
  /* texts that start with a fixed label and end with something the user or the database wrote */
  var PRE = [['Pick up: ', 'استلام من: '], ['To: ', 'إلى: '], ['From: ', 'من: '], ['Hours: ', 'مواعيد العمل: '], ['Reply to ', 'الرد على '], ['by ', 'بواسطة '], ['Flip card for ', 'اقلب كارت ']];

  var AR = /[\u0600-\u06FF]/;
  function money(s) { return s.replace(/-\s*EGP\s*([\d.]+)/g, '- $1 جنيه').replace(/EGP\s*([\d.]+)/g, '$1 جنيه'); }
  function brand(s) { return s.replace(/Le'Aglak/g, BRAND); }

  /* tr(text) -> the Arabic text, or the same text when there is nothing to translate.
     exactOnly is used inside chat bubbles, where only whole known sentences are changed. */
  function tr(s, exactOnly) {
    s = String(s);
    var t = s.trim(); if (!t) return s;
    var lead = s.slice(0, s.indexOf(t.charAt(0))), trail = s.slice(lead.length + t.length);
    var key = t.replace(/\s+/g, ' '), out = D[key];
    if (out === undefined && !exactOnly) out = guess(key);
    if (out === undefined || out === key) return s;
    return lead + out + trail;
  }
  function guess(key) {
    if (AR.test(key)) return undefined;
    var i, m, r;
    for (i = 0; i < PAT.length; i++) { m = key.match(PAT[i][0]); if (m) { r = PAT[i][1](m); if (r) return r; } }
    for (i = 0; i < PRE.length; i++) if (key.indexOf(PRE[i][0]) === 0) { var rest = key.slice(PRE[i][0].length), rr = D[rest] !== undefined ? D[rest] : guess(rest); return PRE[i][1] + (rr !== undefined ? rr : rest); }
    if (key.indexOf(' · ') > 0) { /* "Bakery · Giza · 3 reviews": translate each part */
      var parts = key.split(' · '), changed = false;
      parts = parts.map(function (p) { var q = D[p]; if (q === undefined) q = guess(p); if (q !== undefined && q !== p) { changed = true; return q; } return p; });
      if (changed) return parts.join(' · ');
    }
    if (/EGP\s*[\d.]/.test(key) || key.indexOf("Le'Aglak") > -1) { r = brand(money(key)); if (r !== key) return r; }
    return undefined;
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { tr: tr, D: D, T: T };
  if (typeof document === 'undefined') return;

  /* ---------- the page ---------- */
  window.LANG = LANG;
  window.tr = function (s) { return LANG === 'ar' ? tr(s) : s; };
  window.toggleLang = function () {
    try { localStorage.setItem('lang', LANG === 'ar' ? 'en' : 'ar'); } catch (e) {}
    location.reload(); return false;
  };
  window.langButtonHTML = function () {
    return '<a href="#" class="btn white langbtn" data-notr onclick="return toggleLang()" title="' + (LANG === 'ar' ? 'English' : 'العربية') + '">' + (LANG === 'ar' ? 'EN' : 'عربي') + '</a>';
  };
  var root = document.documentElement;
  root.setAttribute('lang', LANG); root.setAttribute('dir', LANG === 'ar' ? 'rtl' : 'ltr');

  /* a floating button for pages that have no top bar (welcome, login, register...) */
  function floatButton() {
    if (document.getElementById('nav') || document.querySelector('.langbtn')) return;
    var a = document.createElement('a'); a.href = '#'; a.className = 'langfloat'; a.setAttribute('data-notr', '');
    a.textContent = LANG === 'ar' ? 'EN' : 'عربي'; a.title = LANG === 'ar' ? 'English' : 'العربية';
    a.onclick = function () { return toggleLang(); };
    a.style.cssText = 'position:fixed;top:12px;inset-inline-end:12px;z-index:60;background:#fff;color:#0B1F4B;border:1px solid #D9E0F0;border-radius:20px;padding:6px 16px;font:700 14px system-ui,sans-serif;text-decoration:none;box-shadow:0 4px 14px rgba(11,31,75,.18)';
    document.body.appendChild(a);
  }

  if (LANG !== 'ar') { document.addEventListener('DOMContentLoaded', floatButton); return; }

  /* Arabic mode: translate texts, attributes, dialogs, and everything added later */
  var SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, NOSCRIPT: 1, CODE: 1 }, ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
  function skipEl(el) {
    for (var e = el; e && e.nodeType === 1; e = e.parentNode) {
      if (SKIP[e.tagName] || e.hasAttribute('data-notr') || (e.id && e.id.indexOf('chtl') === 0)) return true;
    }
    return false;
  }
  function doText(n) {
    var p = n.parentNode; if (!p || p.nodeType !== 1 || skipEl(p)) return;
    var s = n.nodeValue; if (!s || !/[A-Za-z]/.test(s)) return;
    var r = tr(s, !!(p.closest && p.closest('.chat,.msg')));
    if (r !== s) n.nodeValue = r;
  }
  function doAttr(el, a) {
    var v = el.getAttribute(a); if (!v || !/[A-Za-z]/.test(v) || skipEl(el)) return;
    var r = tr(v); if (r !== v) el.setAttribute(a, r);
  }
  function scan(node) {
    if (node.nodeType === 3) return doText(node);
    if (node.nodeType !== 1 || skipEl(node.parentNode && node.parentNode.nodeType === 1 ? node.parentNode : node)) return;
    var els = [node].concat([].slice.call(node.querySelectorAll('*')));
    els.forEach(function (el) {
      if (el.tagName === 'OPTION' && !el.hasAttribute('value')) el.setAttribute('value', el.textContent); /* the server keeps getting the English value */
      ATTRS.forEach(function (a) { if (el.hasAttribute(a)) doAttr(el, a); });
    });
    var w = document.createTreeWalker(node, NodeFilter.SHOW_TEXT, null), n, list = [];
    while ((n = w.nextNode())) list.push(n);
    list.forEach(doText);
  }
  new MutationObserver(function (recs) {
    recs.forEach(function (r) {
      if (r.type === 'childList') r.addedNodes.forEach(scan);
      else if (r.type === 'characterData') doText(r.target);
      else if (r.type === 'attributes') doAttr(r.target, r.attributeName);
    });
  }).observe(root, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  document.addEventListener('DOMContentLoaded', function () { scan(root); floatButton(); });

  var oc = window.confirm, oa = window.alert;
  window.confirm = function (m) { return oc.call(window, tr(m)); };
  window.alert = function (m) { return oa.call(window, tr(m)); };
})();
