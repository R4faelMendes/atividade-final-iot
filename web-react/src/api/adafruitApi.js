import axios from "axios";

const api = axios.create({
  baseURL: "/adafruit/",
  timeout: 10000,
  headers: {
    accept: "application/json",
    "Content-Type": "application/json",
  },
});

const adafruitApi = {
  toggleLED: (stateLED) => api.post("estadoled/data", stateLED),
  getLED: () => api.get("estadoled/data/last"),
  getLuminosidade: () => api.get("luminosidade/data/last"),
  getModoAutomatico: () => api.get("modoautomatico/data/last"),
  setModoAutomatico: (data) => api.post("modoautomatico/data", data),
  getLimiteLuz: () => api.get("limiteluz/data/last"),
  setLimiteLuz: (data) => api.post("limiteluz/data", data),
};

export default adafruitApi;