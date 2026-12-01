#include<Arduino.h>
#include"AdafruitIO_WiFi.h"
#include"secrets.h"

// Pinos do circuito
const int LED_PIN = 14;
const int BOTAO_PIN = 27;
const int LDR_PIN = 34;

// Conexão com o Adafruit IO
AdafruitIO_WiFi io(IO_USERNAME, IO_KEY, WIFI_SSID, WIFI_PASS);
AdafruitIO_Feed *feedEstadoLed = io.feed("estadoled");
AdafruitIO_Feed *feedLuminosidade = io.feed("luminosidade");
AdafruitIO_Feed *feedModoAutomatico = io.feed("modoautomatico");
AdafruitIO_Feed *feedLimiteLuz = io.feed("limiteluz");

// Estado compartilhado do LED e do modo automático
bool estadoLed = false;
bool modoAutomatico = false;
int limiteLuz = 50;
const int HISTERESE_LUZ = 5;

// Controle de debounce do botão
int ultimaLeituraBotao = HIGH;
int estadoBotaoEstavel = HIGH;
unsigned long ultimaMudancaBotao = 0;
const unsigned long TEMPO_DEBOUNCE = 50;

// Controle do envio periódico do LDR
unsigned long ultimoEnvioLdr = 0;
const unsigned long INTERVALO_LDR = 3000;
int luminosidadeAnterior = -1;

// Protótipos das funções
void handleEstadoLed(AdafruitIO_Data *data);
void handleModoAutomatico(AdafruitIO_Data *data);
void handleLimiteLuz(AdafruitIO_Data *data);
void atualizarLed();
void publicarEstadoLed();
void aplicarModoAutomatico(int luminosidadeAtual);
void verificarBotao();
int lerLuminosidadePercentual();

void setup()
{
    Serial.begin(115200);

    pinMode(LED_PIN, OUTPUT);
    digitalWrite(LED_PIN, LOW);
    pinMode(BOTAO_PIN, INPUT_PULLUP);

    // ADC de 12 bits: valores de 0 a 4095
    analogReadResolution(12);
    pinMode(LDR_PIN, INPUT);

    // Registra as callbacks que recebem comandos remotos
    feedEstadoLed->onMessage(handleEstadoLed);
    feedModoAutomatico->onMessage(handleModoAutomatico);
    feedLimiteLuz->onMessage(handleLimiteLuz);

    Serial.println("Conectando ao Adafruit IO...");
    io.connect();

    while (io.status() < AIO_CONNECTED)
    {
        Serial.print(".");
        delay(500);
    }

    Serial.println();
    Serial.println(io.statusText());

    // Recupera os últimos estados armazenados nos feeds
    feedEstadoLed->get();
    feedModoAutomatico->get();
    feedLimiteLuz->get();
}

void loop()
{
    // Mantém a comunicação ativa e processa mensagens
    io.run();
    verificarBotao();

    // Realiza uma nova leitura a cada 3 segundos
    if (millis() - ultimoEnvioLdr >= INTERVALO_LDR)
    {
        ultimoEnvioLdr = millis();
        int luminosidadeAtual = lerLuminosidadePercentual();

        Serial.print("Luminosidade: ");
        Serial.print(luminosidadeAtual);
        Serial.println("%");

        // Publica somente quando o valor se alterar
        if (luminosidadeAtual != luminosidadeAnterior)
        {
            if (feedLuminosidade->save(luminosidadeAtual))
            {
                luminosidadeAnterior = luminosidadeAtual;
            }
        }

        if (modoAutomatico)
        {
            aplicarModoAutomatico(luminosidadeAtual);
        }
    }
}

// Callback: recebe um comando publicado no feed estadoled
void handleEstadoLed(AdafruitIO_Data *data)
{
    if (modoAutomatico)
    {
        Serial.println("Modo automático ativo: comando manual ignorado.");
        return;
    }

    String valorRecebido = data->toString();
    valorRecebido.trim();
    valorRecebido.toLowerCase();

    if (valorRecebido == "true")
    {
        estadoLed = true;
    }
    else if (valorRecebido == "false")
    {
        estadoLed = false;
    }
    else
    {
        Serial.println("Valor recebido não reconhecido.");
        return;
    }

    // Atualiza o LED sem publicar novamente o comando recebido
    atualizarLed();
    Serial.print("Estado recebido: ");
    Serial.println(valorRecebido);
}

// Callback: ativa ou desativa o modo automático
void handleModoAutomatico(AdafruitIO_Data *data)
{
    String valorRecebido = data->toString();
    valorRecebido.trim();
    valorRecebido.toLowerCase();

    if (valorRecebido == "true")
    {
        modoAutomatico = true;
        Serial.println("Modo automático ativado.");
        if (luminosidadeAnterior >= 0)
        {
            aplicarModoAutomatico(luminosidadeAnterior);
        }
    }
    else if (valorRecebido == "false")
    {
        modoAutomatico = false;
        Serial.println("Modo automático desativado (modo manual).");
    }
}

// Callback: atualiza o limite de luminosidade (0 a 100)
void handleLimiteLuz(AdafruitIO_Data *data)
{
    int novoLimite = constrain(data->toInt(), 0, 100);
    limiteLuz = novoLimite;
    Serial.print("Limite de luz atualizado para: ");
    Serial.print(limiteLuz);
    Serial.println("%");

    if (modoAutomatico && luminosidadeAnterior >= 0)
    {
        aplicarModoAutomatico(luminosidadeAnterior);
    }
}

void aplicarModoAutomatico(int luminosidadeAtual)
{
    bool novoEstado = estadoLed;

    // Liga abaixo do limite; desliga ao atingir limite + histerese (evita oscilações)
    if (!estadoLed && luminosidadeAtual < limiteLuz)
    {
        novoEstado = true;
    }
    else if (estadoLed && luminosidadeAtual >= min(100, limiteLuz + HISTERESE_LUZ))
    {
        novoEstado = false;
    }

    if (novoEstado != estadoLed)
    {
        estadoLed = novoEstado;
        atualizarLed();
        publicarEstadoLed();
    }
}

void atualizarLed()
{
    digitalWrite(LED_PIN, estadoLed ? HIGH : LOW);
}

void publicarEstadoLed()
{
    // String evita o warning de conversão de literal para char*
    String valor = estadoLed ? "true" : "false";

    if (feedEstadoLed->save(valor))
    {
        Serial.print("Estado enviado: ");
        Serial.println(valor);
    }
    else
    {
        Serial.println("Não foi possível publicar o estado.");
    }
}

void verificarBotao()
{
    int leituraAtual = digitalRead(BOTAO_PIN);

    // Registra o instante em que a leitura se alterou
    if (leituraAtual != ultimaLeituraBotao)
    {
        ultimaMudancaBotao = millis();
        ultimaLeituraBotao = leituraAtual;
    }

    // Aceita apenas alterações estáveis por 50 ms
    if (millis() - ultimaMudancaBotao >= TEMPO_DEBOUNCE)
    {
        if (leituraAtual != estadoBotaoEstavel)
        {
            estadoBotaoEstavel = leituraAtual;

            // INPUT_PULLUP: LOW indica pressionamento
            if (estadoBotaoEstavel == LOW)
            {
                if (modoAutomatico)
                {
                    Serial.println("Modo automático ativo: botão físico ignorado.");
                    return;
                }
                estadoLed = !estadoLed;
                atualizarLed();
                publicarEstadoLed();
            }
        }
    }
}

int lerLuminosidadePercentual()
{
    // Lê o sinal analógico do divisor de tensão
    int leitura = analogRead(LDR_PIN);

    // Converte a escala do ADC para 0 a 100
    int percentual = map(leitura, 0, 4095, 0, 100);
    return constrain(percentual, 0, 100);
}