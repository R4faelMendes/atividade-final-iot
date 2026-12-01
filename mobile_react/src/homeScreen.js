import React, { useEffect, useRef, useState } from "react";
import { View, Text, Button, TextInput, StyleSheet } from "react-native";
import api from "./axios/axios";

const HomeScreen = () => {
  const [stateLED, setStateLED] = useState({ value: null });
  const [luminosidade, setLuminosidade] = useState(null);
  const [modoAutomatico, setModoAutomatico] = useState(null);
  const [limiteLuz, setLimiteLuz] = useState("50");
  const [mensagem, setMensagem] = useState("Sincronizando...");
  const [enviando, setEnviando] = useState(false);
  const ocupado = useRef(false);

  // Consulta os feeds sem sobrepor requisições
  async function atualizarDados() {
    if (ocupado.current) return;
    ocupado.current = true;

    try {
      const [respostaLED, respostaLDR, respostaModo, respostaLimite] = await Promise.all([
        api.getLED(),
        api.getLuminosidade(),
        api.getModoAutomatico(),
        api.getLimiteLuz(),
      ]);
      const valorLED = String(respostaLED.data.value).trim().toLowerCase();
      const valorLDR = Number(respostaLDR.data.value);
      const valorModo = String(respostaModo.data.value).trim().toLowerCase();
      const valorLimite = Number(respostaLimite.data.value);

      if (valorLED === "true" || valorLED === "false") {
        setStateLED({ value: valorLED === "true" });
      }
      if (Number.isFinite(valorLDR) && valorLDR >= 0 && valorLDR <= 100) {
        setLuminosidade(valorLDR);
      }
      if (valorModo === "true" || valorModo === "false") {
        setModoAutomatico(valorModo === "true");
      }
      if (Number.isFinite(valorLimite) && valorLimite >= 0 && valorLimite <= 100) {
        setLimiteLuz(String(valorLimite));
      }
      setMensagem("Dados sincronizados");
    } catch (error) {
      setMensagem("Não foi possível consultar os feeds.");
    } finally {
      ocupado.current = false;
    }
  }

  // Consulta imediatamente e depois a cada 3 segundos
  useEffect(() => {
    atualizarDados();
    const intervalo = setInterval(atualizarDados, 3000);
    return () => clearInterval(intervalo);
  }, []);

  // Publica um novo comando apenas quando o usuário toca no botão
  async function ledToggle() {
    if (ocupado.current || stateLED.value === null || modoAutomatico) return;
    ocupado.current = true;
    setEnviando(true);
    const novoEstado = !stateLED.value;

    try {
      await api.toggleLED({ value: String(novoEstado) });
      setStateLED({ value: novoEstado });
      setMensagem("Comando enviado");
    } catch (error) {
      setMensagem("Não foi possível enviar o comando.");
    } finally {
      ocupado.current = false;
      setEnviando(false);
    }
  }

  async function alternarModoAutomatico() {
    if (ocupado.current) return;
    ocupado.current = true;
    setEnviando(true);
    const novoModo = !(modoAutomatico === true);

    try {
      await api.setModoAutomatico({ value: String(novoModo) });
      setModoAutomatico(novoModo);
      setMensagem(novoModo ? "Modo automático ativado" : "Modo manual ativado");
    } catch (error) {
      setMensagem("Não foi possível alterar o modo.");
    } finally {
      ocupado.current = false;
      setEnviando(false);
    }
  }

  async function salvarLimiteLuz() {
    if (ocupado.current) return;
    const valor = Math.max(0, Math.min(100, Number(limiteLuz) || 0));
    ocupado.current = true;
    setEnviando(true);

    try {
      await api.setLimiteLuz({ value: String(valor) });
      setLimiteLuz(String(valor));
      setMensagem(`Limite de luz salvo em ${valor}%`);
    } catch (error) {
      setMensagem("Não foi possível salvar o limite.");
    } finally {
      ocupado.current = false;
      setEnviando(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.titulo}>Controle de iluminação IoT</Text>
      <Text style={styles.texto}>
        LED: {stateLED.value === null ? "Aguardando leitura" : stateLED.value ? "Ligado" : "Desligado"}
      </Text>
      <Text style={styles.texto}>
        Luminosidade: {luminosidade === null ? "Aguardando leitura" : `${luminosidade}%`}
      </Text>
      <Button
        title={stateLED.value ? "Desligar LED" : "Ligar LED"}
        onPress={ledToggle}
        disabled={enviando || stateLED.value === null || modoAutomatico === true}
        color="#164E82"
      />
      {modoAutomatico ? (
        <Text style={styles.aviso}>
          Controle manual desabilitado enquanto o modo automático estiver ativo.
        </Text>
      ) : null}

      <Text style={styles.texto}>
        Modo: {modoAutomatico === null ? "Aguardando leitura" : modoAutomatico ? "Automático" : "Manual"}
      </Text>
      <Button
        title={modoAutomatico ? "Voltar ao modo manual" : "Ativar modo automático"}
        onPress={alternarModoAutomatico}
        disabled={enviando}
        color="#0F766E"
      />

      <View style={styles.linhaLimite}>
        <Text style={styles.texto}>Limite (%):</Text>
        <TextInput
          style={styles.input}
          keyboardType="numeric"
          value={limiteLuz}
          onChangeText={setLimiteLuz}
          maxLength={3}
        />
        <Button title="Salvar" onPress={salvarLimiteLuz} disabled={enviando} color="#164E82" />
      </View>

      <Text style={styles.mensagem}>{mensagem}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "center", padding: 24, gap: 16, backgroundColor: "#F4F6F9" },
  titulo: { fontSize: 24, fontWeight: "bold", color: "#172B40" },
  texto: { fontSize: 18, color: "#172B40" },
  aviso: { fontSize: 14, color: "#B45309" },
  linhaLimite: { flexDirection: "row", alignItems: "center", gap: 10 },
  input: {
    borderWidth: 1,
    borderColor: "#94A3B8",
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    width: 64,
    backgroundColor: "#FFFFFF",
    fontSize: 16,
  },
  mensagem: { fontSize: 16, color: "#334155" },
});

export default HomeScreen;