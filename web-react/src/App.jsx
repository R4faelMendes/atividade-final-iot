import { useEffect, useRef, useState } from "react";
import api from "./api/adafruitApi";
import "./App.css";

function App() {
  const [estadoLed, setEstadoLed] = useState(null);
  const [luminosidade, setLuminosidade] = useState(null);
  const [modoAutomatico, setModoAutomatico] = useState(null);
  const [limiteLuz, setLimiteLuz] = useState("50");
  const [mensagem, setMensagem] = useState("Sincronizando...");
  const [enviando, setEnviando] = useState(false);
  const ocupado = useRef(false);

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
        setEstadoLed(valorLED === "true");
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

  useEffect(() => {
    atualizarDados();
    const intervalo = setInterval(atualizarDados, 3000);
    return () => clearInterval(intervalo);
  }, []);

  async function alternarLed() {
    if (ocupado.current || estadoLed === null || modoAutomatico) return;
    ocupado.current = true;
    setEnviando(true);
    const novoEstado = !estadoLed;

    try {
      await api.toggleLED({ value: String(novoEstado) });
      setEstadoLed(novoEstado);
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

  async function salvarLimiteLuz(e) {
    e.preventDefault();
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
    <>
      <a className="atalho" href="#conteudo">Ir para o conteúdo principal</a>

      <header className="topo">
        <h1>Controle de iluminação IoT</h1>
        <p>Controle do LED e monitoramento da luminosidade.</p>
      </header>

      <main id="conteudo" className="conteudo" tabIndex={-1}>
        <section className="card" aria-labelledby="secao-led">
          <h2 id="secao-led">Controle do LED</h2>

          {/* A mudança de estado pode ser anunciada pelo leitor de tela */}
          <p role="status" aria-live="polite">
            Estado atual: <strong>{estadoLed === null ? "Aguardando leitura" : estadoLed ? "Ligado" : "Desligado"}</strong>
          </p>

          {/* Rótulo fixo, com estado pressionado indicado pelo aria-pressed */}
          <button
            type="button"
            onClick={alternarLed}
            aria-pressed={estadoLed === true}
            disabled={enviando || estadoLed === null || modoAutomatico === true}
            className="botao-principal"
          >
            Alternar LED
          </button>
          <p>
            {modoAutomatico
              ? "Controle manual desabilitado enquanto o modo automático estiver ativo."
              : estadoLed === null
                ? "Aguardando sincronização."
                : estadoLed
                  ? "Pressione para desligar."
                  : "Pressione para ligar."}
          </p>
        </section>

        <section className="card" aria-labelledby="secao-auto">
          <h2 id="secao-auto">Modo automático</h2>
          <p>
            Modo atual: <strong>{modoAutomatico === null ? "Aguardando leitura" : modoAutomatico ? "Automático" : "Manual"}</strong>
          </p>
          <button
            type="button"
            onClick={alternarModoAutomatico}
            disabled={enviando}
            className="botao-principal"
          >
            {modoAutomatico ? "Voltar ao modo manual" : "Ativar modo automático"}
          </button>

          <form onSubmit={salvarLimiteLuz} style={{ marginTop: "12px", display: "flex", gap: "8px", alignItems: "center", justifyContent: "center" }}>
            <label htmlFor="limite-luz">Limite de luz (%):</label>
            <input
              id="limite-luz"
              type="number"
              min="0"
              max="100"
              value={limiteLuz}
              onChange={(e) => setLimiteLuz(e.target.value)}
              style={{ width: "70px", padding: "4px" }}
            />
            <button type="submit" disabled={enviando}>Salvar</button>
          </form>
        </section>

        <section className="card" aria-labelledby="secao-ldr">
          <h2 id="secao-ldr">Luminosidade</h2>
          <p>
            Valor atual: <strong>{luminosidade === null ? "Aguardando leitura" : `${luminosidade}%`}</strong>
          </p>
          <p>
            Ambiente: <strong>{luminosidade === null ? "Não identificado" : luminosidade < 30 ? "Escuro" : "Claro"}</strong>
          </p>
        </section>

        <p className="mensagem" role="status" aria-live="polite">{mensagem}</p>
      </main>
    </>
  );
}

export default App;