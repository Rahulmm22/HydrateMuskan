
// server.js - Express server to accept subscriptions and send push
require('dotenv').config()
const express = require('express')
const webpush = require('web-push')
const bodyParser = require('body-parser')
const cors = require('cors')

const app = express()
app.use(cors())
app.use(bodyParser.json({limit: '64kb'}))

const PORT = process.env.PORT || 4000
const VAPID_PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY

if(!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY){
  console.error('Missing VAPID keys. Set VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY in env.')
  process.exit(1)
}

webpush.setVapidDetails(
  'mailto:you@example.com',
  VAPID_PUBLIC_KEY,
  VAPID_PRIVATE_KEY
)

// Simple in-memory subscriptions array (demo). Replace with DB for production.
const subscriptions = []

app.get('/vapidPublicKey', (req, res) => {
  res.send(VAPID_PUBLIC_KEY)
})

app.post('/subscribe', (req, res) => {
  const sub = req.body
  if(!sub || !sub.endpoint) return res.status(400).json({error:'Invalid subscription'})
  const exists = subscriptions.find(s => s.endpoint === sub.endpoint)
  if(!exists) subscriptions.push(sub)
  console.log('New subscription added. Total:', subscriptions.length)
  res.json({success:true})
})

app.post('/sendNotification', async (req, res) => {
  const payload = req.body.payload || { title:'Drink water', body:'Time to drink water 💧', url:'/' }
  const results = []
  for(const sub of subscriptions.slice()){
    try{
      await webpush.sendNotification(sub, JSON.stringify(payload))
      results.push({endpoint: sub.endpoint, success: true})
    }catch(err){
      console.warn('Failed sending to', sub.endpoint, err.statusCode || err)
      results.push({endpoint: sub.endpoint, success:false, error: (err.body||err.message)})
      if(err.statusCode === 410 || err.statusCode === 404){
        const i = subscriptions.findIndex(s => s.endpoint === sub.endpoint)
        if(i >= 0) subscriptions.splice(i, 1)
      }
    }
  }
  res.json({success:true, results})
})

app.get('/subs', (req,res) => {
  res.json({count:subscriptions.length})
})

app.listen(PORT, () => console.log(`Server listening on port ${PORT}`))