# App de Clima Inteligente

Projeto front-end em HTML, CSS e JavaScript puro que consome a API OpenWeather para mostrar clima atual e previsão dos próximos dias.

## Funcionalidades

- Busca por cidade
- Clima atual: temperatura, nome da cidade, descrição e ícone
- Previsão de 5 dias
- Tratamento de erros (cidade inválida, falha de rede/API)
- Loading durante requisições
- Animações suaves de entrada
- Salva a última cidade no `localStorage`
- Geolocalização automática (com fallback para busca manual)

## Como rodar

1. Obtenha uma chave gratuita em: https://openweathermap.org/api
2. Abra o arquivo `script.js` e substitua:
   - `const OPENWEATHER_API_KEY = "SUA_CHAVE_AQUI";`
3. Abra `index.html` no navegador.

## Estrutura

- `index.html`: marcação do app
- `styles.css`: layout, responsividade, tema e animações
- `script.js`: integração com API, renderização e lógica de interface

## Observação

Por ser front-end puro, a chave da API fica exposta no navegador. Para produção, o ideal é usar um backend/proxy para proteger a chave.
