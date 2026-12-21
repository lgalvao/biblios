import { createApp } from 'vue'
import { createPinia } from 'pinia'
import 'bootstrap/dist/css/bootstrap.min.css'
import '../index.css'
import '../App.css'
import './layout.css'
import App from './App.vue'

createApp(App).use(createPinia()).mount('#root')
