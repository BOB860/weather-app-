const WEATHER_API = 'https://api.open-meteo.com/v1/forecast';
const GEO_API = 'https://nominatim.openstreetmap.org/reverse';

const NUMBER_PATTERN = /^-?\d+(\.\d+)?$/;

const WEATHER_CODES = {
    0: ['Ясно', '☀️'],
    1: ['Преимущественно ясно', '🌤️'],
    2: ['Переменная облачность', '⛅'],
    3: ['Пасмурно', '☁️'],
    45: ['Туман', '🌫️'],
    48: ['Туман', '🌫️'],
    51: ['Морось', '🌦️'],
    53: ['Морось', '🌦️'],
    55: ['Морось', '🌦️'],
    56: ['Ледяная морось', '🌧️'],
    57: ['Ледяная морось', '🌧️'],
    61: ['Дождь', '🌧️'],
    63: ['Дождь', '🌧️'],
    65: ['Сильный дождь', '🌧️'],
    66: ['Ледяной дождь', '🌧️'],
    67: ['Ледяной дождь', '🌧️'],
    71: ['Снег', '🌨️'],
    73: ['Снег', '🌨️'],
    75: ['Сильный снег', '❄️'],
    77: ['Снежные зёрна', '❄️'],
    80: ['Ливень', '🌧️'],
    81: ['Ливень', '🌧️'],
    82: ['Сильный ливень', '⛈️'],
    85: ['Снегопад', '🌨️'],
    86: ['Снегопад', '❄️'],
    95: ['Гроза', '⛈️'],
    96: ['Гроза с градом', '⛈️'],
    99: ['Гроза с градом', '⛈️']
};

const MONTH_NAMES = [
    'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
    'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'
];

function validateCoordinates(latitude, longitude) {
    if (latitude.trim() === '' || longitude.trim() === '') {
        return 'Заполните оба поля';
    }
    if (!NUMBER_PATTERN.test(latitude.trim())
        || !NUMBER_PATTERN.test(longitude.trim())) {
        return 'Координаты должны быть числами, например 55.75';
    }
    const lat = Number(latitude);
    const lon = Number(longitude);
    if (lat < -90 || lat > 90) {
        return 'Широта должна быть от -90 до 90';
    }
    if (lon < -180 || lon > 180) {
        return 'Долгота должна быть от -180 до 180';
    }
    return null;
}

function showValidationError(message) {
    const errorElement = document.getElementById('error');
    errorElement.textContent = message;
    errorElement.hidden = false;
}

function hideValidationError() {
    document.getElementById('error').hidden = true;
}

function getWeatherDescription(weatherCode) {
    const info = WEATHER_CODES[weatherCode];
    return info ? info[0] : 'Погода';
}

function getWeatherIcon(weatherCode) {
    const info = WEATHER_CODES[weatherCode];
    return info ? info[1] : '🌡️';
}

function formatLocalTime(timeString) {
    const [date, time] = timeString.split('T');
    const [, month, day] = date.split('-');
    return `${Number(day)} ${MONTH_NAMES[Number(month) - 1]}, ${time}`;
}

function buildMapUrl(latitude, longitude) {
    const lat = Number(latitude);
    const lon = Number(longitude);
    const span = 0.02;
    const west = lon - span;
    const south = lat - span;
    const east = lon + span;
    const north = lat + span;
    const bbox = `${west},${south},${east},${north}`;
    return 'https://www.openstreetmap.org/export/embed.html'
        + `?bbox=${bbox}&layer=mapnik&marker=${lat},${lon}`;
}

async function fetchWeatherData(latitude, longitude) {
    const url = `${WEATHER_API}?latitude=${latitude}&longitude=${longitude}`
        + '&current=temperature_2m,weather_code,wind_speed_10m'
        + '&timezone=auto';
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error('Не удалось получить погоду');
    }
    return response.json();
}

async function fetchPlaceName(latitude, longitude) {
    const url = `${GEO_API}?lat=${latitude}&lon=${longitude}`
        + '&format=json&accept-language=ru';
    try {
        const response = await fetch(url);
        const data = await response.json();
        return data.display_name || 'Неизвестное место';
    } catch {
        return 'Неизвестное место';
    }
}

function createTextRow(className, text) {
    const element = document.createElement('p');
    element.className = className;
    element.textContent = text;
    return element;
}

function createWidgetBody(weather, placeName) {
    const body = document.createElement('div');
    body.className = 'widget__body';
    body.append(
        createTextRow('widget__icon', getWeatherIcon(weather.weather_code)),
        createTextRow('widget__temperature', `${Math.round(weather.temperature_2m)}°`),
        createTextRow('widget__description', getWeatherDescription(weather.weather_code)),
        createTextRow('widget__place', placeName),
        createTextRow('widget__details', `Ветер: ${weather.wind_speed_10m} км/ч`),
        createTextRow('widget__details', `Местное время: ${formatLocalTime(weather.time)}`)
    );
    return body;
}

function createRemoveButton(widget) {
    const button = document.createElement('button');
    button.className = 'widget__remove';
    button.type = 'button';
    button.textContent = '×';
    button.setAttribute('aria-label', 'Удалить виджет');
    button.addEventListener('click', () => widget.remove());
    return button;
}

function createMap(latitude, longitude) {
    const map = document.createElement('iframe');
    map.className = 'widget__map';
    map.title = 'Карта местоположения';
    map.src = buildMapUrl(latitude, longitude);
    map.loading = 'lazy';
    return map;
}

async function addWeatherWidget(latitude, longitude) {
    const [weatherData, placeName] = await Promise.all([
        fetchWeatherData(latitude, longitude),
        fetchPlaceName(latitude, longitude)
    ]);
    const widget = document.createElement('section');
    widget.className = 'widget';
    widget.append(createMap(latitude, longitude));
    widget.append(createWidgetBody(weatherData.current, placeName));
    widget.append(createRemoveButton(widget));
    document.getElementById('widgets').prepend(widget);
}

async function handleShowWeather() {
    const latitudeInput = document.getElementById('latitude');
    const longitudeInput = document.getElementById('longitude');
    const showButton = document.getElementById('show-weather');
    hideValidationError();
    const error = validateCoordinates(latitudeInput.value, longitudeInput.value);
    if (error) {
        showValidationError(error);
        return;
    }
    showButton.disabled = true;
    try {
        await addWeatherWidget(latitudeInput.value, longitudeInput.value);
        latitudeInput.value = '';
        longitudeInput.value = '';
    } catch {
        showValidationError('Не удалось загрузить погоду. Попробуйте ещё раз');
    } finally {
        showButton.disabled = false;
    }
}

document.getElementById('weather-form').addEventListener('submit', (event) => {
    event.preventDefault();
    handleShowWeather();
});
