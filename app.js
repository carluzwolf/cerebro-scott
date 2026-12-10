// Cérebro do Scott — só leitura.
// Lê a memória do Scott no Firebase (nó scott/memory) e o estado
// (nó scott/state) com login anônimo, e mostra quem ele conhece, o
// que ele sabe e como ele trata cada pessoa. Não escreve nada.
(function () {
  'use strict'

  var $ = function (id) { return document.getElementById(id) }
  var state = { people: {}, botState: null, filter: '' }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;')
  }

  function digitsOf(jid) {
    return String(jid || '').split('@')[0].replace(/\D/g, '')
  }

  function formatPhone(digits) {
    var d = String(digits || '')
    if (d.length === 13 && d.slice(0, 2) === '55') {
      return '(' + d.slice(2, 4) + ') ' + d.slice(4, 9) + '-' + d.slice(9)
    }
    if (d.length === 12 && d.slice(0, 3) === '244') return '+' + d.slice(0, 3) + ' ' + d.slice(3)
    if (d.length > 2) return '+' + d
    return d || '—'
  }

  function moodLabel(mood) {
    if (mood >= 5) return 'Ama demais 💙'
    if (mood === 4) return 'Ama'
    if (mood === 3) return 'Gosta muito'
    if (mood === 2) return 'Gosta'
    if (mood === 1) return 'Simpatiza'
    if (mood === 0) return 'Neutro'
    if (mood === -1) return 'Meio frio'
    if (mood === -2) return 'Frio'
    if (mood === -3) return 'Não gosta'
    if (mood === -4) return 'Odeia'
    return 'Odeia demais'
  }

  function moodClass(mood) {
    if (mood > 0) return ''
    if (mood < 0) return 'neg'
    return 'zero'
  }

  // Como o Scott trata essa pessoa, a partir do cargo + humor.
  function treatment(p) {
    if (p.role === 'dono') return 'Dono e criador — respeito total. É o favorito do Scott.'
    if (p.role === 'admin') return 'Administrador(a) — nenhuma regra automática age sobre essa pessoa.'
    var m = p.mood || 0
    if (m >= 4) return 'O Scott ama essa pessoa — trata com muito carinho.'
    if (m >= 2) return 'O Scott gosta bastante — trata bem, com carinho.'
    if (m >= -1) return 'Tratamento neutro por enquanto.'
    if (m >= -3) return 'O Scott tá frio com essa pessoa — responde seco.'
    return 'O Scott não gosta dessa pessoa — frio e distante.'
  }

  function roleBadge(p) {
    if (p.role === 'dono') return '<span class="badge owner">👑 Dono</span>'
    if (p.role === 'admin') return '<span class="badge admin">🛡️ Admin</span>'
    return '<span class="badge member">Membro</span>'
  }

  function relTime(ts) {
    if (!ts) return 'nunca'
    var diff = Date.now() - ts
    if (diff < 60 * 1000) return 'agora mesmo'
    if (diff < 60 * 60 * 1000) return 'há ' + Math.floor(diff / 60000) + ' min'
    if (diff < 24 * 60 * 60 * 1000) return 'há ' + Math.floor(diff / 3600000) + ' h'
    if (diff < 48 * 60 * 60 * 1000) return 'ontem'
    if (diff < 30 * 24 * 60 * 60 * 1000) return 'há ' + Math.floor(diff / 86400000) + ' dias'
    return new Date(ts).toLocaleDateString('pt-BR')
  }

  function fullDate(ts) {
    if (!ts) return '—'
    return new Date(ts).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })
  }

  function peopleList() {
    var out = []
    Object.keys(state.people || {}).forEach(function (key) {
      var p = state.people[key] || {}
      out.push({
        key: key,
        number: digitsOf(key),
        name: p.name || key,
        role: p.role || 'member',
        notes: p.notes || '',
        facts: Array.isArray(p.facts) ? p.facts : [],
        history: Array.isArray(p.history) ? p.history : [],
        lastSeen: p.lastSeen || 0,
        mood: typeof p.mood === 'number' ? p.mood : 0
      })
    })
    // Dono primeiro, depois admins, depois por humor (maior primeiro).
    var rank = { dono: 0, admin: 1, member: 2 }
    out.sort(function (a, b) {
      var ra = rank[a.role]; if (ra === undefined) ra = 2
      var rb = rank[b.role]; if (rb === undefined) rb = 2
      var r = ra - rb
      if (r !== 0) return r
      return b.mood - a.mood
    })
    return out
  }

  function renderStats(list) {
    var facts = 0
    var moodSum = 0
    var admins = 0
    list.forEach(function (p) {
      facts += p.facts.length
      moodSum += p.mood
      if (p.role === 'admin' || p.role === 'dono') admins++
    })
    $('statPeople').textContent = list.length
    $('statAdmins').textContent = admins
    $('statFacts').textContent = facts
    $('statMood').textContent = list.length ? (moodSum / list.length).toFixed(1) : '–'
    // Favoritos: dono é o favorito; 2º é o maior humor (sem o dono).
    var owner = list.find(function (p) { return p.role === 'dono' })
    var second = null
    list.forEach(function (p) {
      if (p.role === 'dono') return
      if (p.mood > 0 && (!second || p.mood > second.mood)) second = p
    })
    if (owner || second) {
      $('favorites').hidden = false
      $('favLine').textContent = owner
        ? '💙 Favorito: ' + owner.name + ' (dono e criador)'
        : ''
      $('secondFavLine').textContent = second
        ? '😼 Segundo favorito: ' + second.name + ' (humor ' + (second.mood > 0 ? '+' : '') + second.mood + ')'
        : 'Segundo favorito: ainda em disputa — ninguém conquistou o Scott.'
    } else {
      $('favorites').hidden = true
    }
  }

  function cardHtml(p) {
    var pct = Math.round(((p.mood + 5) / 10) * 100)
    return '<button type="button" class="card" data-key="' + esc(p.key) + '">' +
      '<h3>' + esc(p.name) + '</h3>' +
      '<div class="num">' + esc(formatPhone(p.number)) + '</div>' +
      roleBadge(p) +
      '<div class="mood-row"><span>Humor ' + (p.mood > 0 ? '+' : '') + p.mood + '</span>' +
      '<div class="mood-bar"><div class="mood-fill ' + moodClass(p.mood) + '" style="width:' + pct + '%"></div></div>' +
      '<span>' + esc(moodLabel(p.mood)) + '</span></div>' +
      '<p class="treat">' + esc(treatment(p)) + '</p>' +
      (p.notes ? '<p class="notes">' + esc(p.notes) + '</p>' : '') +
      '<div class="counts">' + p.facts.length + ' fato(s) · ' + p.history.length + ' troca(s) guardada(s) · visto ' + esc(relTime(p.lastSeen)) + '</div>' +
      '</button>'
  }

  function renderPeople() {
    var list = peopleList()
    renderStats(list)
    var q = state.filter.trim().toLowerCase()
    if (q) list = list.filter(function (p) { return p.name.toLowerCase().indexOf(q) !== -1 })
    $('emptyMsg').hidden = list.length !== 0
    $('grid').innerHTML = list.map(cardHtml).join('')
    Array.prototype.forEach.call(document.querySelectorAll('.card'), function (el) {
      el.addEventListener('click', function () { openModal(el.getAttribute('data-key')) })
    })
  }

  function openModal(key) {
    var p = peopleList().find(function (x) { return x.key === key })
    if (!p) return
    var pct = Math.round(((p.mood + 5) / 10) * 100)
    var html = '<h3>' + esc(p.name) + '</h3>' +
      '<div class="num">' + esc(formatPhone(p.number)) + ' · visto por último: ' + esc(fullDate(p.lastSeen)) + '</div>' +
      roleBadge(p) +
      '<div class="mood-row"><span>Humor ' + (p.mood > 0 ? '+' : '') + p.mood + '</span>' +
      '<div class="mood-bar"><div class="mood-fill ' + moodClass(p.mood) + '" style="width:' + pct + '%"></div></div>' +
      '<span>' + esc(moodLabel(p.mood)) + '</span></div>' +
      '<p class="treat"><b>Como o Scott trata:</b> ' + esc(treatment(p)) + '</p>' +
      (p.notes ? '<h4>📝 Notas</h4><p>' + esc(p.notes) + '</p>' : '') +
      '<h4>📌 Fatos que ele lembra (' + p.facts.length + ')</h4>' +
      (p.facts.length
        ? '<ul>' + p.facts.map(function (f) { return '<li>' + esc(f) + '</li>' }).join('') + '</ul>'
        : '<p class="muted">Nenhum fato guardado ainda.</p>') +
      '<h4>💬 Últimas trocas guardadas (' + p.history.length + ')</h4>' +
      (p.history.length
        ? '<div class="hist">' + p.history.slice(-10).reverse().map(function (h) {
            var who = h.role === 'scott' ? '<span class="who scott">Scott:</span>' : '<span class="who">' + esc(p.name) + ':</span>'
            return '<p>' + who + ' ' + esc(h.text) + ' <span class="when">(' + esc(relTime(h.at)) + ')</span></p>'
          }).join('') + '</div>'
        : '<p class="muted">Nenhuma troca guardada ainda.</p>')
    $('modalBody').innerHTML = html
    $('modal').hidden = false
  }

  function closeModal() { $('modal').hidden = true }

  function renderState() {
    var s = state.botState
    if (!s) { $('stateBox').textContent = 'Carregando…'; return }
    var groups = Array.isArray(s.groups) ? s.groups : []
    var marks = s.marks || {}
    var warned = s.statusMentionWarned || {}
    var dmCount = s.campaignDM ? Object.keys(s.campaignDM).length : 0
    var markList = Object.keys(marks).map(function (k) {
      var m = marks[k] || {}
      return { name: m.name || k, count: m.count || 0 }
    }).filter(function (m) { return m.count > 0 })
    markList.sort(function (a, b) { return b.count - a.count })
    var warnedList = Object.keys(warned).map(function (k) {
      var p = (state.people || {})[k] || (state.people || {})[digitsOf(k)]
      return (p && p.name) || formatPhone(digitsOf(k))
    })
    var html = '<p><b>Bot:</b> ' + (s.botOn === false ? 'desligado' : 'ligado ✅') + '</p>' +
      '<p><b>Grupos registrados:</b> ' + (groups.length ? '' : 'nenhum') + '</p>' +
      (groups.length ? '<ul>' + groups.map(function (g) {
        return '<li>' + esc(g.name || g.jid) + ' — modo ' + esc(g.mode || '?') + '</li>'
      }).join('') + '</ul>' : '') +
      '<p><b>Marcas (/marcar — 3 = remove):</b> ' + (markList.length ? '' : 'ninguém marcado') + '</p>' +
      (markList.length ? '<ul>' + markList.map(function (m) {
        return '<li>' + esc(m.name) + ' — ' + m.count + ' marca(s)</li>'
      }).join('') + '</ul>' : '') +
      '<p><b>Avisos de menção no Status (1º aviso dado):</b> ' + (warnedList.length ? warnedList.map(esc).join(', ') : 'ninguém') + '</p>' +
      '<p><b>DMs da campanha enviadas:</b> ' + dmCount + ' pessoa(s)</p>'
    $('stateBox').innerHTML = html
  }

  function setStatus(text, cls) {
    var pill = $('statusPill')
    pill.textContent = text
    pill.className = 'pill ' + (cls || '')
  }

  function stamp() {
    $('updatedAt').textContent = 'Atualizado às ' + new Date().toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo' })
  }

  function refresh() {
    renderPeople()
    renderState()
    stamp()
  }

  function boot() {
    $('search').addEventListener('input', function (e) {
      state.filter = e.target.value || ''
      renderPeople()
    })
    $('modalClose').addEventListener('click', closeModal)
    $('modalBackdrop').addEventListener('click', closeModal)
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal() })
    $('refreshBtn').addEventListener('click', refresh)

    if (!window.SCOTT_FIREBASE || !window.SCOTT_FIREBASE.apiKey || !window.SCOTT_FIREBASE.databaseURL) {
      setStatus('Configuração faltando', 'error')
      $('stateBox').textContent = 'O arquivo firebase-config.js não tem a configuração do Firebase.'
      return
    }
    try {
      firebase.initializeApp(window.SCOTT_FIREBASE)
    } catch (err) {
      setStatus('Erro ao iniciar', 'error')
      $('stateBox').textContent = 'Não consegui iniciar o Firebase: ' + err.message
      return
    }
    setStatus('Entrando…', 'loading')
    firebase.auth().signInAnonymously()
      .then(function () {
        setStatus('🟢 Ao vivo', 'live')
        var db = firebase.database()
        db.ref('scott/memory').on('value', function (snap) {
          var val = snap.val() || {}
          state.people = val.people || {}
          refresh()
        }, function (err) {
          setStatus('Erro ao ler memória', 'error')
          $('stateBox').textContent = 'Não consegui ler a memória: ' + err.message
        })
        db.ref('scott/state').on('value', function (snap) {
          state.botState = snap.val() || null
          renderState()
          stamp()
        })
      })
      .catch(function (err) {
        setStatus('Erro de acesso', 'error')
        $('stateBox').textContent = 'Não consegui entrar (login anônimo): ' + err.message
      })
  }

  document.addEventListener('DOMContentLoaded', boot)
})()
