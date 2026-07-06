require('dotenv').config();
const express = require('express');
const axios = require('axios');

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;
const ACCESS_TOKEN = process.env.ACCESS_TOKEN;
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

const IG_API_URL = 'https://graph.facebook.com/v21.0/17841465620867061/messages';

// 1. GET /webhook — верификация
app.get('/webhook', (req, res) => {
  if (
    req.query['hub.mode'] === 'subscribe' &&
    req.query['hub.verify_token'] === 'growthlab_secret_2024'
  ) {
    return res.status(200).send(req.query['hub.challenge']);
  }
  return res.sendStatus(403);
});

// 2. POST /webhook — приём входящих
app.post('/webhook', (req, res) => {
  console.log('Пришло сообщение');
  return res.sendStatus(200);
});

// 3. POST /api/send — отправка текста в Instagram
app.post('/api/send', async (req, res) => {
  const { recipientId, message } = req.body;

  try {
    const response = await axios.post(
      IG_API_URL,
      {
        recipient: { id: recipientId },
        message: { text: message },
        messaging_type: 'MESSAGE_TAG',
        tag: 'HUMAN_AGENT',
      },
      {
        params: { access_token: ACCESS_TOKEN },
      }
    );
    res.json(response.data);
  } catch (error) {
    console.error('Send error:', error.response?.data || error.message);
    res.status(500).json(error.response?.data || { error: error.message });
  }
});

// 4. POST /api/send-ai — генерация через OpenAI + отправка в Instagram
app.post('/api/send-ai', async (req, res) => {
  const { recipientId, task } = req.body;

  try {
    // Шаг 1: OpenAI генерирует текст
    const aiResponse = await axios.post(
      'https://api.openai.com/v1/chat/completions',
      {
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: 'Ты маркетолог, пиши коротко на русском',
          },
          { role: 'user', content: task },
        ],
      },
      {
        headers: { Authorization: `Bearer ${OPENAI_API_KEY}` },
      }
    );

    const aiText = aiResponse.data.choices[0].message.content;

    // Шаг 2: отправляем в Instagram
    const igResponse = await axios.post(
      IG_API_URL,
      {
        recipient: { id: recipientId },
        message: { text: aiText },
        messaging_type: 'MESSAGE_TAG',
        tag: 'HUMAN_AGENT',
      },
      {
        params: { access_token: ACCESS_TOKEN },
      }
    );

    res.json({ generated_text: aiText, result: igResponse.data });
  } catch (error) {
    console.error('Send-AI error:', error.response?.data || error.message);
    res.status(500).json(error.response?.data || { error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});