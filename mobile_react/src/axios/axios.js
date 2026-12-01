import axios from "axios";

const api = axios.create({
  baseURL: `https://io.adafruit.com/api/v2/${process.env.EXPO_PUBLIC_ADAFRUIT_USER}/feeds/`,
  timeout: 10000,
  headers: {
    accept: "application/json",
    "Content-Type": "application/json",
    "X-AIO-Key": process.env.EXPO_PUBLIC_ADAFRUIT_KEY,
  },
});

const adafruitApi = {
  // Publica o novo estado do LED
  toggleLED: (stateLED) => api.post("estadoled/data", stateLED),

  // Consulta o último estado do LED
  getLED: () => api.get("estadoled/data/last"),

  // Consulta a última leitura do LDR
  getLuminosidade: () => api.get("luminosidade/data/last"),

  // Modo automático e limite de luminosidade
  getModoAutomatico: () => api.get("modoautomatico/data/last"),
  setModoAutomatico: (data) => api.post("modoautomatico/data", data),
  getLimiteLuz: () => api.get("limiteluz/data/last"),
  setLimiteLuz: (data) => api.post("limiteluz/data", data),
};

export default adafruitApi;