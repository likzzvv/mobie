const MOVIES = [{"id": "dune2", "title": "Дюна: Часть вторая", "genre": "Фантастика", "year": "2024", "rating": "8.5", "type": "Фильм", "duration": "2 ч 46 мин", "poster": "img/dune2.jpg"}, {"id": "oppenheimer", "title": "Оппенгеймер", "genre": "Драма", "year": "2023", "rating": "8.3", "type": "Фильм", "duration": "3 ч 00 мин", "poster": "img/oppenheimer.jpg"}, {"id": "barbie", "title": "Барби", "genre": "Комедия", "year": "2023", "rating": "6.8", "type": "Фильм", "duration": "1 ч 54 мин", "poster": "img/barbie.jpg"}, {"id": "eeaao", "title": "Всё везде и сразу", "genre": "Фантастика", "year": "2022", "rating": "7.8", "type": "Фильм", "duration": "2 ч 19 мин", "poster": "img/eeaao.jpg"}, {"id": "parasite", "title": "Паразиты", "genre": "Триллер", "year": "2019", "rating": "8.5", "type": "Фильм", "duration": "2 ч 12 мин", "poster": "img/parasite.jpg"}, {"id": "interstellar", "title": "Интерстеллар", "genre": "Фантастика", "year": "2014", "rating": "8.7", "type": "Фильм", "duration": "2 ч 49 мин", "poster": "img/interstellar.jpg"}, {"id": "inception", "title": "Начало", "genre": "Фантастика", "year": "2010", "rating": "8.8", "type": "Фильм", "duration": "2 ч 28 мин", "poster": "img/inception.jpg"}, {"id": "blade2049", "title": "Бегущий по лезвию 2049", "genre": "Фантастика", "year": "2017", "rating": "8.0", "type": "Фильм", "duration": "2 ч 44 мин", "poster": "img/blade2049.jpg"}, {"id": "severance", "title": "Разделение", "genre": "Фантастика", "year": "2022", "rating": "8.7", "type": "Сериал", "duration": "2 сезона", "poster": "img/severance.jpg"}, {"id": "slowhorses", "title": "Медленные лошади", "genre": "Драма", "year": "2022", "rating": "8.2", "type": "Сериал", "duration": "4 сезона", "poster": "img/slowhorses.jpg"}, {"id": "succession", "title": "Наследники", "genre": "Драма", "year": "2018", "rating": "8.9", "type": "Сериал", "duration": "4 сезона", "poster": "img/succession.jpg"}, {"id": "blackmirror", "title": "Чёрное зеркало", "genre": "Триллер", "year": "2011", "rating": "8.8", "type": "Сериал", "duration": "7 сезонов", "poster": "img/blackmirror.jpg"}, {"id": "breakingbad", "title": "Во все тяжкие", "genre": "Драма", "year": "2008", "rating": "9.5", "type": "Сериал", "duration": "5 сезонов", "poster": "img/breakingbad.jpg"}, {"id": "tedlasso", "title": "Тед Лассо", "genre": "Комедия", "year": "2020", "rating": "8.8", "type": "Сериал", "duration": "3 сезона", "poster": "img/tedlasso.jpg"}];
const STORAGE_KEY = "mobie-watchlist";
const readLocalList = () => { try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); } catch { return []; } };
const writeLocalList = list => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(list)); } catch { /* localStorage может быть недоступен */ } };
const getMovie = id => MOVIES.find(movie => movie.id === id);

/* Состояние входа. Токен хранится в localStorage (js/api.js), профиль — здесь. */
const authState = { user: null, list: [] };
const mApi = window.MobieApi ? window.MobieApi.api : null;
const isSignedIn = () => Boolean(authState.user && mApi && mApi.token());

/* Если сервер отвечает — используем его данные, иначе работаем с localStorage (статика). */
function readList(){ return authState.user ? authState.list.map(movie => movie.id) : readLocalList(); }
function saveList(list){ if(authState.user) return; writeLocalList(list); }

async function refreshWatchlist(){
 if(!isSignedIn()){ authState.user=null; authState.list=[]; return; }
 try{
  const movies=await mApi.watchlist();
  authState.user=authState.user||{};
  authState.list=movies;
 }catch(error){
  if(error.status===401){ mApi.setToken(""); authState.user=null; authState.list=[]; }
 }
}

function updateSaveButtons(){
 const saved=readList();
 document.querySelectorAll("[data-save]").forEach(button=>{
  const active=saved.includes(button.dataset.save);
  button.textContent=active?"✓ В списке":"＋ В мой список";
  button.classList.toggle("is-saved",active);
 });
}

function syncNavAccount(){
 const link=document.querySelector(".nav-account");
 if(!link)return;
 if(authState.user){link.textContent=authState.user.username;link.href="account.html";}
 else {link.textContent="Войти";link.href="account.html";}
}

document.addEventListener("click", async event=>{
 const saveButton=event.target.closest("[data-save]");
 if(saveButton){
  const id=saveButton.dataset.save;
  if(authState.user&&mApi){
   try{
    if(readList().includes(id))await mApi.removeFromWatchlist(id); else await mApi.addToWatchlist(id);
    await refreshWatchlist();
   }catch(error){ if(error.status===401){authState.user=null;mApi.setToken("");} }
  } else {
   let list=readLocalList();
   list=list.includes(id)?list.filter(item=>item!==id):[...list,id];
   writeLocalList(list);
  }
  updateSaveButtons();
  renderMovie();
  if(document.getElementById("watchlist-grid"))renderWatchlist();
 }
 const removeButton=event.target.closest("[data-remove]");
 if(removeButton){
  const id=removeButton.dataset.remove;
  if(authState.user&&mApi){
   try{ await mApi.removeFromWatchlist(id); await refreshWatchlist(); }catch{}
  } else { writeLocalList(readLocalList().filter(item=>item!==id)); }
  updateSaveButtons();
  renderWatchlist();
 }
});
const catalogGrid=document.getElementById("catalog-grid");
function renderCatalog(){
 if(!catalogGrid)return;
 const query=(document.getElementById("search-input").value||"").trim().toLocaleLowerCase("ru");
 const genres=[...document.querySelectorAll('input[name="genre"]:checked')].map(el=>el.value);
 const selectedType=document.querySelector('input[name="type"]:checked').value;
 const sort=document.getElementById("sort-select").value;
 const cards=[...catalogGrid.querySelectorAll(".movie-card[data-movie-id]")];
 const visibleCards=cards.filter(card=>{
  const title=(card.dataset.title||"").toLocaleLowerCase("ru");
  const genre=card.dataset.genre||"";
  const type=card.dataset.type||"";
  const cardGenres=genre.split(",").map(item=>item.trim());
  const genreMatch=!genres.length||genres.some(item=>cardGenres.includes(item));
  return (!query||title.includes(query))&&genreMatch&&(selectedType==="all"||type===selectedType);
 });
 visibleCards.sort((a,b)=>{
  const yearDiff=Number(b.dataset.year)-Number(a.dataset.year);
  const ratingDiff=Number(b.dataset.rating)-Number(a.dataset.rating);
  const titleDiff=(a.dataset.title||"").localeCompare(b.dataset.title||"","ru");
  if(sort==="year")return yearDiff;
  if(sort==="year-asc")return -yearDiff;
  if(sort==="rating-asc")return -ratingDiff;
  if(sort==="title")return titleDiff;
  if(sort==="title-desc")return -titleDiff;
  return ratingDiff;
 });
 cards.forEach(card=>{card.hidden=!visibleCards.includes(card);});
 visibleCards.forEach(card=>catalogGrid.appendChild(card));
 document.getElementById("results-count").textContent=`Найдено: ${visibleCards.length} из ${cards.length}`;
 document.getElementById("empty-state").hidden=visibleCards.length!==0;
 updateSaveButtons();
}
if(catalogGrid){
 const filtersForm=document.getElementById("filters-form");if(filtersForm)filtersForm.addEventListener("submit",event=>event.preventDefault());
 ["search-input","sort-select"].forEach(id=>document.getElementById(id).addEventListener(id==="search-input"?"input":"change",renderCatalog));
 document.querySelectorAll('.filter-panel input').forEach(el=>el.addEventListener("change",renderCatalog));
 document.getElementById("reset-filters").addEventListener("click",()=>{document.getElementById("search-input").value="";document.querySelectorAll('input[name="genre"]').forEach(el=>el.checked=false);document.querySelector('input[name="type"][value="all"]').checked=true;document.getElementById("sort-select").value="rating";renderCatalog();});
 renderCatalog();
}
const MOVIE_DETAILS = {
 dune2:{description:'Герцог Пол Атрейдес объединяется с фрименами, чтобы отомстить заговорщикам, уничтожившим его семью, и предотвратить страшное будущее, которое он может предвидеть.',director:'Дени Вильнёв',cast:'Тимоти Шаламе, Зендея, Ребекка Фергюсон',country:'США, Канада',age:'16+',genreFull:'Фантастика, приключения'},
 oppenheimer:{description:'История физика-теоретика Роберта Оппенгеймера и команды учёных, работавших над Манхэттенским проектом и созданием первой атомной бомбы.',director:'Кристофер Нолан',cast:'Киллиан Мёрфи, Эмили Блант, Роберт Дауни-младший',country:'США, Великобритания',age:'18+',genreFull:'Драма, биография, история'},
 barbie:{description:'Барби отправляется из идеального Барбиленда в реальный мир, где её ждут неожиданные открытия о себе и окружающих.',director:'Грета Гервиг',cast:'Марго Робби, Райан Гослинг, Америка Феррера',country:'США, Великобритания',age:'12+',genreFull:'Комедия, приключения, фэнтези'},
 eeaao:{description:'Обычная женщина оказывается втянута в безумное приключение, от которого зависит судьба множества вселенных.',director:'Дэн Кван, Дэниэл Шайнерт',cast:'Мишель Йео, Стефани Сюй, Ке Хюи Куан',country:'США',age:'16+',genreFull:'Фантастика, комедия, приключения'},
 parasite:{description:'Бедная семья постепенно входит в доверие к богатому дому, но тщательно выстроенный план приводит к непредсказуемым последствиям.',director:'Пон Джун-хо',cast:'Сон Кан-хо, Ли Сон-гюн, Чо Ё-джон',country:'Южная Корея',age:'18+',genreFull:'Триллер, драма'},
 interstellar:{description:'Когда Земля становится всё менее пригодной для жизни, группа исследователей отправляется через червоточину на поиски нового дома для человечества.',director:'Кристофер Нолан',cast:'Мэттью Макконахи, Энн Хэтэуэй, Джессика Честейн',country:'США, Великобритания, Канада',age:'12+',genreFull:'Фантастика, драма, приключения'},
 inception:{description:'Команда специалистов проникает в сны людей, чтобы внедрить в сознание цель, которая может изменить реальность.',director:'Кристофер Нолан',cast:'Леонардо ДиКаприо, Джозеф Гордон-Левитт, Эллиот Пейдж',country:'США, Великобритания',age:'12+',genreFull:'Фантастика, боевик, триллер'},
 blade2049:{description:'Офицер полиции Кей раскрывает тайну, способную изменить устройство общества, и отправляется на поиски Рика Декарда.',director:'Дени Вильнёв',cast:'Райан Гослинг, Харрисон Форд, Ана де Армас',country:'США, Канада, Великобритания',age:'18+',genreFull:'Фантастика, драма, триллер'},
 severance:{description:'Сотрудники компании проходят процедуру, разделяющую воспоминания о работе и личной жизни, но загадки корпорации постепенно выходят наружу.',director:'Дэн Эриксон (создатель)',cast:'Адам Скотт, Бритт Лауэр, Джон Туртурро',country:'США',age:'18+',genreFull:'Фантастика, триллер, драма'},
 slowhorses:{description:'Команда опальных сотрудников британской разведки оказывается втянута в опасные операции, где ошибки прошлого не дают покоя.',director:'Джеймс Хоуз и другие',cast:'Гэри Олдман, Джек Лауден, Кристин Скотт Томас',country:'Великобритания',age:'16+',genreFull:'Шпионский триллер, драма'},
 succession:{description:'Влиятельная семья медиамагната борется за контроль над бизнес-империей, пока личные амбиции сталкиваются с семейными узами.',director:'Джесси Армстронг (создатель)',cast:'Брайан Кокс, Джереми Стронг, Сара Снук',country:'США',age:'18+',genreFull:'Драма'},
 blackmirror:{description:'Антология историй о технологиях, обществе и неожиданных последствиях человеческих решений в недалёком будущем.',director:'Чарли Брукер (создатель)',cast:'Разные актёры в разных эпизодах',country:'Великобритания',age:'18+',genreFull:'Фантастика, триллер, драма'},
 breakingbad:{description:'Учитель химии, узнав о тяжёлой болезни, начинает производить наркотики, постепенно меняя собственную жизнь и судьбы близких.',director:'Винс Гиллиган (создатель)',cast:'Брайан Крэнстон, Аарон Пол, Анна Ганн',country:'США',age:'18+',genreFull:'Криминальная драма, триллер'},
 tedlasso:{description:'Американский тренер по футболу приезжает в Англию руководить футбольным клубом и меняет команду своим оптимизмом.',director:'Билл Лоуренс, Джейсон Судейкис и другие',cast:'Джейсон Судейкис, Ханна Уоддингем, Бретт Голдстин',country:'США, Великобритания',age:'12+',genreFull:'Комедия, спорт'}
};
function renderMovie(){
 const host=document.getElementById("movie-detail");if(!host)return;
 const id=new URLSearchParams(location.search).get("id")||"dune2";const m=getMovie(id)||getMovie("dune2");
 const d=MOVIE_DETAILS[m.id]||{};
 const runtime=m.type==='Сериал'?'Количество сезонов': 'Длительность';
 const durationValue=m.type==='Сериал'?m.duration.replace(/сезона|сезонов|сезон/,'сезона'):m.duration;
 host.innerHTML=`<a class="back-link" href="catalog.html">← Назад в каталог</a>
 <article class="detail-layout"><div class="detail-poster"><img src="${m.poster}" alt="Постер: ${m.title}" onerror="this.classList.add('poster-missing')"><span class="poster-rating">★ ${m.rating}</span></div>
 <div class="detail-copy"><p class="eyebrow">MOBIE · ${m.type.toUpperCase()}</p><h1>${m.title}</h1>
 <div class="detail-meta"><span>${d.genreFull||m.genre}</span><span>${m.year}</span><span>${m.duration}</span><span>${d.age||'16+'}</span></div>
 <div class="detail-score"><strong>★ ${m.rating}</strong><span>Рейтинг Mobie</span></div>
 <h2>О ${m.type==='Сериал'?'сериале':'фильме'}</h2><p class="detail-description">${d.description||`«${m.title}» — история, которую стоит добавить в свой список и посмотреть в подходящий момент.`}</p>
 <button class="button detail-save" type="button" data-save="${m.id}">＋ Добавить в «Посмотреть позже»</button></div></article>
 <section class="detail-specs" aria-labelledby="detail-specs-title"><h2 id="detail-specs-title">Характеристики</h2><div class="detail-table-wrap"><table class="detail-table"><tbody>
 <tr><th scope="row">Режиссёр</th><td>${d.director||'Не указано'}</td></tr><tr><th scope="row">В ролях</th><td>${d.cast||'Не указано'}</td></tr><tr><th scope="row">Жанр</th><td>${d.genreFull||m.genre}</td></tr><tr><th scope="row">Год</th><td>${m.year}</td></tr><tr><th scope="row">${runtime}</th><td>${durationValue}</td></tr><tr><th scope="row">Страна</th><td>${d.country||'Не указано'}</td></tr><tr><th scope="row">Возрастное ограничение</th><td>${d.age||'16+'}</td></tr><tr><th scope="row">Тип</th><td>${m.type}</td></tr></tbody></table></div></section>`;
 updateSaveButtons();
 const save=host.querySelector('.detail-save');if(save)save.textContent=readList().includes(m.id)?'✓ Уже в «Посмотреть позже»':'＋ Добавить в «Посмотреть позже»';
}

renderMovie();
function renderWatchlist(){
 const grid=document.getElementById("watchlist-grid");if(!grid)return;
 const list=authState.user?authState.list:readLocalList().map(getMovie).filter(Boolean);
 grid.innerHTML=list.map(m=>`<article class="watch-item"><img src="${m.poster}" alt="Постер: ${m.title}" onerror="this.classList.add('poster-missing')"><div class="watch-item-copy"><p class="eyebrow">${m.genre} · ${m.year}</p><h2><a href="movie.html?id=${m.id}">${m.title}</a></h2><p class="muted">${m.type} · ${m.duration} · ★ ${m.rating}</p></div><button class="remove-button" type="button" data-remove="${m.id}" aria-label="Убрать ${m.title}">Убрать ×</button></article>`).join("");
 document.getElementById("watchlist-empty").hidden=list.length!==0;grid.hidden=list.length===0;
 document.getElementById("watchlist-count").textContent=`В списке: ${list.length} ${list.length===1?"позиция":list.length>1&&list.length<5?"позиции":"позиций"}`;
}
const clearButton=document.getElementById("clear-watchlist");if(clearButton)clearButton.addEventListener("click",async()=>{
 if(authState.user&&mApi){try{await mApi.clearWatchlist();await refreshWatchlist();}catch{}}
 else writeLocalList([]);
 updateSaveButtons();renderMovie();renderWatchlist();
});
function validateContactField(field){
 const value=field.value.trim();let error="";
 if(field.name==="name"&&value.length<2)error="Имя должно содержать минимум 2 символа.";
 if(field.name==="email"&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))error="Введите корректный e-mail, например name@example.com.";

 field.setAttribute("aria-invalid",String(Boolean(error)));
 const errorNode=document.getElementById(`${field.id}-error`);if(errorNode)errorNode.textContent=error;
 return !error;
}
function initContactForm(){
 const form=document.getElementById("contact-form");if(!form)return;
 const fields=[...form.querySelectorAll(".field")];let attempted=false;
 fields.forEach(field=>{
  field.addEventListener("blur",()=>{if(attempted)validateContactField(field);});
  field.addEventListener("input",()=>{if(attempted)validateContactField(field);});
 });
 form.addEventListener("submit",event=>{
  event.preventDefault();attempted=true;
  const valid=fields.map(validateContactField).every(Boolean);
  const status=document.getElementById("form-status");
  if(!valid){status.textContent="Пожалуйста, исправьте ошибки в отмеченных полях.";const firstInvalid=fields.find(field=>field.getAttribute("aria-invalid")==="true");if(firstInvalid)firstInvalid.focus();return;}
  status.textContent="Спасибо! Форма заполнена корректно. Реальная отправка пока не подключена.";
  form.reset();fields.forEach(field=>{field.setAttribute("aria-invalid","false");const errorNode=document.getElementById(`${field.id}-error`);if(errorNode)errorNode.textContent="";});attempted=false;
 });
}
initContactForm();
async function loadWeather(){
 const status=document.getElementById("weather-status");if(!status)return;
 const dataBox=document.getElementById("weather-data");status.textContent="Загружаем погоду…";
 try{
  const response=await fetch("https://api.open-meteo.com/v1/forecast?latitude=55.7558&longitude=37.6173&current=temperature_2m,weather_code&timezone=Europe%2FMoscow");
  if(!response.ok)throw new Error(`HTTP ${response.status}`);
  const data=await response.json();if(!data.current)throw new Error("Weather data missing");
  const code=data.current.weather_code;
  const descriptions={0:"Ясно",1:"Преимущественно ясно",2:"Переменная облачность",3:"Пасмурно",45:"Туман",48:"Изморозь и туман",51:"Лёгкая морось",53:"Морось",55:"Сильная морось",61:"Небольшой дождь",63:"Дождь",65:"Сильный дождь",71:"Небольшой снег",73:"Снег",75:"Сильный снег",80:"Кратковременный дождь",81:"Ливень",82:"Сильный ливень",95:"Гроза",96:"Гроза с градом",99:"Сильная гроза с градом"};
  document.getElementById("weather-temperature").textContent=`${Math.round(data.current.temperature_2m)} °C`;
  document.getElementById("weather-description").textContent=descriptions[code]||"Погодные условия обновлены";
  dataBox.hidden=false;status.textContent="Актуальные данные Open-Meteo.";
 }catch(error){dataBox.hidden=true;status.textContent="Не удалось загрузить погоду. Проверьте подключение.";}
}
loadWeather();
const toggle=document.querySelector(".menu-toggle");if(toggle)toggle.addEventListener("click",()=>{const nav=document.querySelector(".main-nav");const open=nav.classList.toggle("is-open");toggle.setAttribute("aria-expanded",String(open));});

/* ---------- ПР 3: аккаунт и данные с сервера ---------- */

function setFieldError(field, message){
 field.setAttribute("aria-invalid",String(Boolean(message)));
 const errorNode=document.getElementById(`${field.id}-error`);
 if(errorNode)errorNode.textContent=message;
 return !message;
}

function initAccountPage(){
 const guest=document.getElementById("account-guest");if(!guest)return;
 const userBox=document.getElementById("account-user");
 const loginForm=document.getElementById("login-form");
 const registerForm=document.getElementById("register-form");

 // Показываем ровно одну форму: либо вход, либо регистрация — по выбору кнопки.
 function activateTab(name){
  const current=name==="register"?"register":"login";
  loginForm.hidden=current!=="login";
  registerForm.hidden=current!=="register";
  const status=document.getElementById(current==="login"?"login-status":"register-status");
  if(status)status.textContent="";
  // Обновляем адрес, чтобы режим сохранялся после перезагрузки (без перезагрузки страницы).
  const url=new URL(location.href);
  if(current==="register")url.searchParams.set("tab","register");
  else url.searchParams.delete("tab");
  history.replaceState(null,"",url);
 }

 // Переключатель внизу каждой формы: «Зарегистрироваться» / «Войти».
 document.querySelectorAll("[data-auth-tab]").forEach(control=>{
  control.addEventListener("click",()=>activateTab(control.dataset.authTab));
 });

 function showUser(){
  guest.hidden=true;userBox.hidden=false;
  document.getElementById("account-username").textContent=authState.user.username;
  document.getElementById("account-email").textContent=authState.user.email;
  document.getElementById("account-saved-count").textContent=String(authState.list.length);
 }
 function showGuest(){
  guest.hidden=false;userBox.hidden=true;
 }

 loginForm.addEventListener("submit",async event=>{
  event.preventDefault();
  const status=document.getElementById("login-status");
  const usernameField=document.getElementById("login-username");
  const passwordField=document.getElementById("login-password");
  let ok=setFieldError(usernameField,usernameField.value.trim()?"":"Введите имя пользователя.");
  ok=setFieldError(passwordField,passwordField.value?"":"Введите пароль.")&&ok;
  if(!ok){status.textContent="Заполните оба поля.";return;}
  if(!mApi){status.textContent="Сервер недоступен. Запустите python run.py.";return;}
  status.textContent="Проверяем данные…";
  try{
   const result=await mApi.login(usernameField.value.trim(),passwordField.value);
   mApi.setToken(result.token);
   authState.user=result.user;
   await refreshWatchlist();
   syncNavAccount();updateSaveButtons();
   status.textContent="";
   showUser();
  }catch(error){status.textContent=error.message;}
 });

 registerForm.addEventListener("submit",async event=>{
  event.preventDefault();
  const status=document.getElementById("register-status");
  const usernameField=document.getElementById("register-username");
  const emailField=document.getElementById("register-email");
  const passwordField=document.getElementById("register-password");
  const username=usernameField.value.trim();
  const email=emailField.value.trim();
  let ok=setFieldError(usernameField,username.length>=2?"":"Имя должно содержать минимум 2 символа.");
  ok=setFieldError(emailField,/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)?"":"Введите корректный e-mail.")&&ok;
  ok=setFieldError(passwordField,passwordField.value.length>=6?"":"Пароль должен содержать минимум 6 символов.")&&ok;
  if(!ok){status.textContent="Исправьте отмеченные поля.";return;}
  if(!mApi){status.textContent="Сервер недоступен. Запустите python run.py.";return;}
  status.textContent="Создаём аккаунт…";
  try{
   const result=await mApi.register(username,email,passwordField.value);
   mApi.setToken(result.token);
   authState.user=result.user;
   await refreshWatchlist();
   syncNavAccount();updateSaveButtons();
   status.textContent="";
   showUser();
  }catch(error){status.textContent=error.message;}
 });

 const logout=document.getElementById("logout-button");
 if(logout)logout.addEventListener("click",()=>{
  if(mApi)mApi.setToken("");
  authState.user=null;authState.list=[];
  syncNavAccount();updateSaveButtons();
  showGuest();
  activateTab("login");
  const status=document.getElementById("login-status");if(status)status.textContent="Вы вышли из аккаунта.";
 });

 // Вошедшему пользователю формы не нужны — показываем профиль.
 if(authState.user)showUser();
 else{
  // Гостю показываем ровно одну форму: вход по умолчанию, регистрация при ?tab=register.
  const requested=new URLSearchParams(location.search).get("tab");
  showGuest();
  activateTab(requested==="register"?"register":"login");
 }
}

async function bootServerData(){
 if(!mApi)return;
 try{
  const movies=await mApi.movies();
  if(Array.isArray(movies)&&movies.length){
   MOVIES.length=0;
   movies.forEach(movie=>{
    MOVIES.push(movie);
    MOVIE_DETAILS[movie.id]=MOVIE_DETAILS[movie.id]||{};
   });
  }
 }catch{ /* сервер недоступен — остаёмся на локальных данных */ }
 if(mApi.token()){
  try{
   const me=await mApi.me();
   authState.user=me.user;
  }catch{ mApi.setToken(""); }
 }
 if(authState.user)await refreshWatchlist();
 syncNavAccount();updateSaveButtons();
 renderMovie();renderWatchlist();
}

initAccountPage();
bootServerData();

// Cinematic reveal effects; existing catalog, watchlist, and form behavior stays unchanged.
(function initMobieMotion(){
 const reducedMotion=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(reducedMotion)return;
 document.documentElement.classList.add('motion-ready');
 const revealSelector='.page-intro,.section-block,.promo-strip,.catalog-shell,.contact-layout,.watchlist-toolbar,.watchlist-grid,.detail-layout,.detail-copy,.detail-poster,.contact-card,.form-card,.movie-card,.watch-item,.empty-state';
 let observer=null;
 if('IntersectionObserver' in window){
  observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
   if(entry.isIntersecting){entry.target.classList.add('is-visible');observer.unobserve(entry.target);}
  }),{threshold:.08,rootMargin:'0px 0px -35px 0px'});
 }
 function revealWithin(root){
  if(!root||!root.querySelectorAll)return;
  const targets=[];
  if(root.matches&&root.matches(revealSelector))targets.push(root);
  targets.push(...root.querySelectorAll(revealSelector));
  targets.forEach((el,index)=>{
   if(el.dataset.revealReady)return;
   el.dataset.revealReady='true';el.setAttribute('data-reveal','');
   if(el.classList.contains('movie-card'))el.style.setProperty('--reveal-delay',`${Math.min(index%4,3)*65}ms`);
   if(!observer||el.getBoundingClientRect().top<window.innerHeight*.92)el.classList.add('is-visible');
   else observer.observe(el);
  });
 }
 revealWithin(document.querySelector('main'));
 // Карточки каталога уже находятся в HTML; наблюдатель нужен для динамических элементов списка.
 const main=document.querySelector('main');
 if(main&&'MutationObserver' in window){
  const mutations=new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(node=>{if(node.nodeType===1)revealWithin(node);} )));
  mutations.observe(main,{childList:true,subtree:true});
 }
})();
