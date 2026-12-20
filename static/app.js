    const _origFetch = window.fetch.bind(window);
    window.fetch = async (input, init = {}) => {
      const urlStr = typeof input === 'string' ? input : (input && input.url ? input.url : '');
      const isApi = urlStr.startsWith('/api/');
      const opts = { ...init };
      if (isApi) {
        opts.credentials = 'same-origin';
        const savedKey = sessionStorage.getItem('omnimotion_api_key') || '';
        if (savedKey) {
          const hdrs = new Headers(opts.headers || {});
          if (!hdrs.has('X-API-Key')) hdrs.set('X-API-Key', savedKey);
          opts.headers = hdrs;
        }
      }
      const resp = await _origFetch(input, opts);
      const reqMethod = String(opts.method || 'GET').toUpperCase();
      if (isApi && resp.status === 401 && urlStr !== '/api/auth/login' && reqMethod !== 'GET') {
        openAuthModal('Sesi terkunci — masukkan API Key untuk menjalankan aksi.');
      }
      return resp;
    };

    function openAuthModal(errMsg = '') {
      const m = document.getElementById('authModal');
      const e = document.getElementById('authModalErr');
      if (m) m.style.display = 'flex';
      if (e) {
        e.innerText = errMsg || '';
        e.style.display = errMsg ? 'block' : 'none';
      }
      setTimeout(() => document.getElementById('apiKeyInput')?.focus(), 50);
    }

    function closeAuthModal() {
      const m = document.getElementById('authModal');
      if (m) m.style.display = 'none';
    }

    async function refreshAuthStatus() {
      try {
        const res = await _origFetch('/api/auth/status', { credentials: 'same-origin' });
        const data = await res.json();
        const btn = document.getElementById('btnApiAuthStatus');
        if (!btn) return;
        if (data.authenticated) {
          btn.innerText = '🔓 API Aktif';
          btn.style.color = '#34D399';
          btn.style.borderColor = 'rgba(52, 211, 153, 0.45)';
          btn.style.background = 'rgba(16, 185, 129, 0.14)';
        } else {
          btn.innerText = '🔒 API Terkunci';
          btn.style.color = '#FBBF24';
          btn.style.borderColor = 'rgba(245, 158, 11, 0.4)';
          btn.style.background = 'rgba(245, 158, 11, 0.14)';
        }
      } catch (e) {}
    }

    async function submitApiLogin() {
      const val = (document.getElementById('apiKeyInput')?.value || '').trim();
      const errEl = document.getElementById('authModalErr');
      if (!val) {
        if (errEl) { errEl.innerText = 'Masukkan API Key terlebih dahulu.'; errEl.style.display = 'block'; }
        return;
      }
      try {
        const res = await _origFetch('/api/auth/login', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ api_key: val })
        });
        if (res.ok) {
          sessionStorage.setItem('omnimotion_api_key', val);
          closeAuthModal();
          refreshAuthStatus();
          if (typeof loadLocalVideos === 'function') loadLocalVideos();
          if (typeof loadOutputGallery === 'function') loadOutputGallery();
          if (typeof loadStoryProjectsList === 'function') loadStoryProjectsList();
          if (typeof pollCmdLogs === 'function') pollCmdLogs();
        } else {
          if (errEl) { errEl.innerText = 'API Key salah. Cek terminal server atau file .omnimotion_api_key.'; errEl.style.display = 'block'; }
        }
      } catch (e) {
        if (errEl) { errEl.innerText = 'Gagal menghubungi server.'; errEl.style.display = 'block'; }
      }
    }

    let activePreset = 'renx_cinematic';


    function switchTab(tabName, btn) {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('tab-' + tabName)?.classList.add('active');
    }

    const PRESET_EXPLANATIONS = {
      renx_cinematic: '<b>💡 Info Gaya Dipilih (Clippo / Renx Cinematic):</b> Video asli tampil utuh 16:9 di tengah layar (wajah semua pembicara terlihat, tidak terpotong) dengan latar belakang blur estetik, judul besar di atas, dan musik lo-fi pelan. Paling aman untuk podcast 2–3 orang.',
      tekotok_cartoon: '<b>💡 Info Gaya Dipilih (Tekotok 2D Animasi):</b> Menampilkan karakter kartun Beto 2D yang bicara & bergerak di ruangan kartun, lengkap dengan papan topik di atas dan teks besar di lantai. Cocok untuk konten komedi/cerita animasi.',
      hormozi: '<b>💡 Info Gaya Dipilih (Alex Hormozi):</b> Video di-zoom penuh layar vertikal 9:16 dan kamera otomatis mengikuti wajah pembicara. Teks subtitle kuning-hijau besar memantul tiap kata agar penonton betah nonton. Cocok untuk bisnis & motivasi.',
      mrbeast: '<b>💡 Info Gaya Dipilih (MrBeast Style):</b> Video full layar vertikal dengan teks biru cyan & kuning super tebal serta emoji besar yang muncul otomatis. Cocok untuk konten hiburan, challenge, dan klip viral berenergi tinggi.',
      minimal_luxe: '<b>💡 Info Gaya Dipilih (Minimal Luxe):</b> Video full layar vertikal dengan font elegan berwarna emas hangat yang tenang dan berkelas (tanpa efek berlebihan). Cocok untuk obrolan mendalam, finansial, dan podcast serius.',
      cyberpunk: '<b>💡 Info Gaya Dipilih (Cyberpunk Tech):</b> Video full layar vertikal dengan bingkai & teks neon aqua-pink bergaya futuristik. Paling pas untuk topik AI, teknologi, gadget, crypto, atau programming.',
      noir_documentary: '<b>💡 Info Gaya Dipilih (Dark Noir Cinematic):</b> Video tampil utuh 16:9 di tengah dengan nuansa gelap misterius, aksen merah crimson, dan musik lo-fi tegang. Cocok untuk cerita kriminal, investigasi, atau konspirasi.',
      neon_gaming: '<b>💡 Info Gaya Dipilih (Neon Gaming Hype):</b> Video full layar vertikal dengan bingkai hijau neon & ungu elektrik plus animasi teks cepat. Cocok untuk momen clutch gaming, esports, atau reaksi heboh.',
      breaking_news: '<b>💡 Info Gaya Dipilih (Breaking Viral):</b> Video full layar vertikal dengan banner & teks merah-kuning ala berita darurat (Breaking News). Cocok untuk isu hangat, fakta mengejutkan, dan opini keras.',
      retro_vhs: '<b>💡 Info Gaya Dipilih (Retro VHS 90s):</b> Video full layar vertikal dengan warna hangat oranye-amber & pink vaporwave bernuansa kaset 90-an. Cocok untuk kisah nostalgia, musik, atau cerita santai.',
      split_screen: '<b>💡 Info Gaya Dipilih (Split-Screen 2 Pembicara):</b> Layar 9:16 dibagi dua (pembicara kiri di atas, pembicara kanan di bawah) dengan garis neon pembatas & subtitle tepat di tengah. Paling pas untuk podcast 2 orang duduk kiri-kanan.',
      motion_explainer: '<b>💡 Info Gaya Dipilih (Motion Explainer Pro):</b> Gaya TikTok Tech modern: latar grid gelap + partikel bercahaya, badge scene 01/05 di kiri atas, visualizer di kanan atas, frame video menyala di tengah, dan subtitle bersih dengan highlight pill.'
    };

    function selectPreset(presetName, el) {
      document.querySelectorAll('.preset-card').forEach(c => c.classList.remove('active'));
      el.classList.add('active');
      activePreset = presetName;
      const box = document.getElementById('presetExplainBox');
      if (box && PRESET_EXPLANATIONS[presetName]) {
        box.innerHTML = PRESET_EXPLANATIONS[presetName];
      }
    }

    function selectMoment(startTime, duration, title, el) {
      document.querySelectorAll('.moment-card').forEach(c => c.classList.remove('active'));
      if (el) el.classList.add('active');
      document.getElementById('selectedStartTime').value = startTime;
      document.getElementById('selectedDuration').value = duration;
      if (title) document.getElementById('ytHookTitle').value = title;
    }

    async function loadLocalVideos() {
      try {
        const res = await fetch('/api/videos');
        if (!res.ok) return;
        const data = await res.json();
        const select = document.getElementById('localVideoSelect');
        if (!select || !Array.isArray(data.videos)) return;
        select.innerHTML = '';
        data.videos.forEach(v => {
          const opt = document.createElement('option');
          opt.value = v;
          opt.innerText = v;
          select.appendChild(opt);
        });
      } catch (e) {}
    }

    async function fetchYtInfoAndScan() {
      const url = document.getElementById('ytUrl').value;
      if (!url) return alert('Silakan masukkan URL YouTube!');
      
      const badge = document.getElementById('statusIndicator');
      const msg = document.getElementById('statusMsg');
      badge.className = "status-badge status-running";
      badge.innerText = "MEMINDAI TRANSRIP AI...";
      msg.innerText = "AI sedang membaca seluruh percakapan podcast untuk mencari momen paling viral...";

      try {
        const targetDur = parseFloat(document.getElementById('ytScanDuration').value) || 60.0;
        const res = await fetch('/api/youtube/scan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url, target_duration: targetDur })
        });
        const data = await res.json();
        if (data.status === 'success') {
          // Info Card
          document.getElementById('ytTitle').innerText = data.info.title;
          const mins = Math.round(data.info.duration / 60);
          document.getElementById('ytChannel').innerText = `${data.info.channel} • Durasi Total: ${mins} Menit (${data.info.duration}s)`;
          document.getElementById('ytThumb').src = data.info.thumbnail;
          document.getElementById('ytInfoCard').style.display = 'flex';

          // Populate Moments
          const list = document.getElementById('momentsList');
          list.innerHTML = '';

          const ytBase = url.split('&')[0];
          data.moments.forEach((m, idx) => {
            const card = document.createElement('div');
            card.className = 'moment-card' + (idx === 0 ? ' active' : '');
            card.onclick = () => selectMoment(m.start_time, m.duration, m.title, card);
            const ytJumpUrl = `${ytBase}${ytBase.includes('?') ? '&' : '?'}t=${m.start_seconds}s`;
            card.innerHTML = `
              <div style="display: flex; align-items: flex-start; gap: 10px; flex: 1;">
                <input type="checkbox" class="moment-check" data-start="${m.start_time}" data-dur="${m.duration}" data-title="${(m.title || '').replace(/"/g, '&quot;')}" ${idx < 2 ? 'checked' : ''} onclick="event.stopPropagation()" style="margin-top: 4px; width: 16px; height: 16px; accent-color: #00DFD8; cursor: pointer;">
                <div>
                  <span class="moment-badge">🔥 Skor Virality: ${m.score}%</span>
                  <div style="font-weight: 800; font-size: 14px; color: #fff;">${m.title}</div>
                  <div style="font-size: 12px; color: var(--text-dim); margin-top: 3px;">"${m.preview_text}"</div>
                </div>
              </div>
              <div style="text-align: right; min-width: 105px;">
                <div style="color: #00DFD8; font-weight: 800; font-size: 14px;">${m.start_time} - ${m.end_time}</div>
                <div style="font-size: 11px; color: var(--text-dim);">${m.duration} Detik</div>
                <a href="${ytJumpUrl}" target="_blank" onclick="event.stopPropagation()" style="display: inline-block; margin-top: 4px; font-size: 11px; font-weight: 700; color: #FBBF24; text-decoration: none;">▶ Cek di YouTube</a>
              </div>
            `;
            list.appendChild(card);
          });

          // Set default to first moment
          if (data.moments.length > 0) {
            document.getElementById('selectedStartTime').value = data.moments[0].start_time;
            document.getElementById('selectedDuration').value = data.moments[0].duration;
            document.getElementById('ytHookTitle').value = data.moments[0].title || data.info.title || '';
          }

          document.getElementById('momentsContainer').style.display = 'block';

          badge.className = "status-badge status-done";
          badge.innerText = `${data.moments.length} MOMEN VIRAL DITEMUKAN!`;
          msg.innerText = "Momen terbaik sudah otomatis dipilih. Klik tombol di bawah untuk membuat video!";
        } else {
          alert('Gagal memindai video: ' + data.error);
        }
      } catch (e) {
        alert('Error: ' + e);
      }
    }

    function toggleAllMoments() {
      const checks = Array.from(document.querySelectorAll('.moment-check'));
      const allChecked = checks.length > 0 && checks.every(c => c.checked);
      checks.forEach(c => { c.checked = !allChecked; });
    }

    async function handleBatchYoutubeClipper() {
      const url = document.getElementById('ytUrl').value;
      const checks = Array.from(document.querySelectorAll('.moment-check:checked'));
      if (!url) return alert('Masukkan URL YouTube terlebih dahulu!');
      if (checks.length === 0) return alert('Centang minimal 1 momen untuk di-generate batch!');

      const captionMode = document.getElementById('ytCaptionMode').value || 'auto';
      const btn = document.getElementById('btnYtBatch');
      const badge = document.getElementById('statusIndicator');
      const msg = document.getElementById('statusMsg');
      btn.disabled = true;

      for (let i = 0; i < checks.length; i++) {
        const c = checks[i];
        const startTime = c.getAttribute('data-start');
        const duration = parseFloat(c.getAttribute('data-dur')) || 60.0;
        const customTitle = c.getAttribute('data-title') || null;
        btn.innerText = `⏳ BATCH [${i + 1}/${checks.length}] MERENDER ${startTime}...`;
        badge.className = "status-badge status-running";
        badge.innerText = `BATCH ${i + 1}/${checks.length}`;
        msg.innerText = `Memproses momen ${startTime} (${duration}s): ${customTitle || ''}`;

        const res = await fetch('/api/youtube/clip', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url, start_time: startTime, duration, preset: activePreset, custom_title: customTitle, caption_mode: captionMode })
        });
        const data = await res.json();
        if (data.status === 'success') {
          loadPreviewVideo(data.filename, data);
          loadOutputGallery();
        } else {
          alert(`Gagal pada momen ${startTime}: ` + (data.error || 'Unknown error'));
          break;
        }
      }
      btn.disabled = false;
      btn.innerText = "⚡ GENERATE SEMUA MOMEN TERCENTANG SEKALIGUS (BATCH)";
      badge.className = "status-badge status-done";
      badge.innerText = "BATCH SELESAI!";
    }

    async function handleYoutubeClipper(e) {
      e.preventDefault();
      const url = document.getElementById('ytUrl').value;
      const startTime = document.getElementById('selectedStartTime').value || '00:00';
      const duration = parseFloat(document.getElementById('selectedDuration').value) || 45.0;
      const customTitle = document.getElementById('ytHookTitle').value.trim() || null;
      const captionMode = document.getElementById('ytCaptionMode').value || 'auto';
      const btn = document.getElementById('btnYtSubmit');
      setLoading(btn, "MENGUNDUH MOMEN VIRAL HD & RENDERING...");

      const res = await fetch('/api/youtube/clip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, start_time: startTime, duration: duration, preset: activePreset, custom_title: customTitle, caption_mode: captionMode })
      });
      const data = await res.json();
      handleRenderResponse(data, btn);
    }

    function updateScriptStats() {
      const txt = (document.getElementById('scriptNarration').value || '').trim();
      const words = txt ? txt.split(/\s+/).length : 0;
      const secs = Math.round(words / 2.4);
      const el = document.getElementById('scriptStats');
      if (el) el.innerText = `📝 ${words} kata • ⏱️ ~${secs}s`;
    }

    async function generateAiScript() {
      const topic = document.getElementById('scriptTopic').value;
      const style = document.getElementById('scriptStyle').value;
      const durationTarget = document.getElementById('scriptDuration').value || '30s';
      if (!topic) return alert('Masukkan topik terlebih dahulu!');

      const res = await fetch('/api/script/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, style, duration_target: durationTarget })
      });
      const data = await res.json();
      document.getElementById('scriptNarration').value = data.full_narration;
      if (data.title) document.getElementById('scriptCustomTitle').value = data.title;
      updateScriptStats();
    }

    async function handleScriptToVideo(e) {
      e.preventDefault();
      const text = document.getElementById('scriptNarration').value;
      const customTitle = (document.getElementById('scriptCustomTitle').value || '').trim();
      const title = customTitle || document.getElementById('scriptTopic').value || "AI VIDEO SCRIPT";
      const voice = document.getElementById('scriptVoice').value;
      const btn = document.getElementById('btnScriptSubmit');

      if (!text) return alert('Naskah belum dibuat!');
      setLoading(btn, "SINTESIS SUARA & MERENDER CLIP...");

      const res = await fetch('/api/script/render', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, title, voice, preset: activePreset })
      });
      const data = await res.json();
      handleRenderResponse(data, btn);
    }

    async function handleLocalRender(e) {
      e.preventDefault();
      const videoName = document.getElementById('localVideoSelect').value;
      const btn = document.getElementById('btnLocalSubmit');
      setLoading(btn, "MERENDER CLIPPER PRO...");

      const formData = new FormData();
      formData.append('video_name', videoName);
      formData.append('preset', activePreset);

      const res = await fetch('/api/render', { method: 'POST', body: formData });
      const data = await res.json();
      handleRenderResponse(data, btn);
    }

    function setLoading(btn, text) {
      btn.disabled = true;
      btn.innerText = "⏳ " + text;
      const badge = document.getElementById('statusIndicator');
      const msg = document.getElementById('statusMsg');
      badge.className = "status-badge status-running";
      badge.innerText = "SEDANG BERJALAN";
      msg.innerText = "AI sedang memproses tugas Anda...";
      const pWrap = document.getElementById('renderProgressWrap');
      const pBar = document.getElementById('renderProgressBar');
      const pPct = document.getElementById('renderProgressPct');
      if (pWrap && pBar && pPct) {
        pWrap.style.display = 'block';
        pBar.style.width = '6%';
        pPct.innerText = '6%';
      }
    }

    function handleRenderResponse(data, btn) {
      const badge = document.getElementById('statusIndicator');
      const msg = document.getElementById('statusMsg');

      if (data.status === "success") {
        badge.className = "status-badge status-done";
        badge.innerText = "SELESAI!";
        msg.innerText = "Video klip 9:16 berhasil dibuat!";
        btn.disabled = false;
        btn.innerText = "⚡ PROSES LAGI";

        const player = document.getElementById('previewPlayer');
        const placeholder = document.getElementById('previewPlaceholder');
        const dlContainer = document.getElementById('downloadBtnContainer');
        const dlBtn = document.getElementById('downloadBtn');

        player.src = `/api/output/${data.filename}?t=${Date.now()}`;
        player.style.display = "block";
        placeholder.style.display = "none";
        dlBtn.href = `/api/output/${data.filename}`;
        const srtBtn = document.getElementById('downloadSrtBtn');
        if (srtBtn) {
          if (data.srt_filename) {
            srtBtn.href = `/api/output/${data.srt_filename}`;
            srtBtn.style.display = "block";
          } else {
            srtBtn.style.display = "none";
          }
        }
        const thumbBox = document.getElementById('thumbPreviewBox');
        const thumbImg = document.getElementById('thumbPreviewImg');
        const thumbBtn = document.getElementById('downloadThumbBtn');
        if (thumbBox && thumbImg && thumbBtn) {
          if (data.thumb_filename) {
            const tUrl = `/api/output/${data.thumb_filename}?t=${Date.now()}`;
            thumbImg.src = tUrl;
            thumbBtn.href = `/api/output/${data.thumb_filename}`;
            thumbBtn.download = data.thumb_filename;
            thumbBox.style.display = 'block';
          } else {
            thumbBox.style.display = 'none';
          }
        }
        const metaBox = document.getElementById('metadataBox');
        if (metaBox) {
          if (data.captions || data.metadata_text) {
            renderSocialCaptionsPanel(data.filename, data.captions, data.metadata_text);
          } else if (data.filename) {
            fetchAndRenderCaptions(data.filename);
          } else {
            metaBox.style.display = "none";
          }
        }
        dlContainer.style.display = "block";
        player.play();
        loadOutputGallery();
        const pWrap = document.getElementById('renderProgressWrap');
        const pBar = document.getElementById('renderProgressBar');
        const pPct = document.getElementById('renderProgressPct');
        if (pWrap && pBar && pPct) {
          pBar.style.width = '100%';
          pPct.innerText = '100%';
          setTimeout(() => { pWrap.style.display = 'none'; }, 1200);
        }
      } else {
        badge.className = "status-badge";
        badge.innerText = "GAGAL";
        msg.innerText = data.error || "Terjadi kesalahan saat pemrosesan.";
        btn.disabled = false;
        btn.innerText = "COBA LAGI";
      }
    }

    let currentCaptionsState = { filename: '', tab: 'tiktok', tiktok: '', instagram: '', youtube: '', pinned: '', all: '' };

    function buildYoutubeTabText(cap) {
      if (!cap) return '';
      const nl = String.fromCharCode(10);
      const titles = (cap.youtube_titles || []).map((t, i) => `Judul ${i + 1}: ${t}`).join(nl);
      return `${titles ? titles + nl + nl : ''}Deskripsi Shorts:${nl}${cap.youtube_description || ''}`.trim();
    }

    function renderSocialCaptionsPanel(filename, cap, fallbackMetaText) {
      const metaBox = document.getElementById('metadataBox');
      const editor = document.getElementById('socialCaptionEditor');
      const badge = document.getElementById('captionAiBadge');
      const metaPre = document.getElementById('metadataTextPre');
      if (!metaBox || !editor) return;

      const allText = (cap && cap.metadata_text) || fallbackMetaText || '';
      currentCaptionsState = {
        filename: filename || currentCaptionsState.filename,
        tab: currentCaptionsState.tab || 'tiktok',
        tiktok: (cap && cap.tiktok) || allText,
        instagram: (cap && cap.instagram) || allText,
        youtube: cap ? buildYoutubeTabText(cap) : allText,
        pinned: (cap && cap.pinned_comment) || '',
        all: allText,
      };
      if (metaPre) metaPre.innerText = allText;
      if (badge) {
        if (cap && cap.ai_powered) {
          badge.style.color = '#4ADE80';
          badge.innerText = `🤖 AI (${cap.model || '9router'})`;
        } else if (cap) {
          badge.style.color = '#FBBF24';
          badge.innerText = '⚡ Template Otomatis';
        } else {
          badge.innerText = '';
        }
      }
      metaBox.style.display = 'block';
      switchCaptionTab(currentCaptionsState.tab || 'tiktok');
    }

    function switchCaptionTab(tab) {
      const editor = document.getElementById('socialCaptionEditor');
      if (editor && currentCaptionsState.tab) {
        currentCaptionsState[currentCaptionsState.tab] = editor.value;
      }
      currentCaptionsState.tab = tab;
      if (editor) editor.value = currentCaptionsState[tab] || currentCaptionsState.all || '';
      document.querySelectorAll('.cap-tab-btn').forEach(btn => {
        const active = btn.getAttribute('data-tab') === tab;
        btn.style.background = active ? '#F59E0B' : 'rgba(255,255,255,0.08)';
        btn.style.color = active ? '#000' : '#E2E8F0';
        btn.style.border = active ? 'none' : '1px solid rgba(255,255,255,0.16)';
      });
    }

    function copyActiveSocialCaption() {
      const editor = document.getElementById('socialCaptionEditor');
      const text = editor ? editor.value : '';
      if (!text) return;
      navigator.clipboard.writeText(text);
      alert(`✅ Caption ${currentCaptionsState.tab.toUpperCase()} disalin!`);
    }

    function copyAllSocialCaptions() {
      const editor = document.getElementById('socialCaptionEditor');
      if (editor && currentCaptionsState.tab) currentCaptionsState[currentCaptionsState.tab] = editor.value;
      const text = currentCaptionsState.all || (editor ? editor.value : '');
      if (!text) return;
      navigator.clipboard.writeText(text);
      alert('✅ Semua caption (TikTok, IG Reels, YT Shorts) disalin!');
    }

    async function fetchAndRenderCaptions(filename) {
      if (!filename) return;
      try {
        const res = await fetch(`/api/captions/${encodeURIComponent(filename)}`);
        const data = await res.json();
        if (data.status === 'success' && data.captions) {
          renderSocialCaptionsPanel(filename, data.captions, data.captions.metadata_text);
        }
      } catch (e) {}
    }

    async function regenerateCurrentCaptions() {
      const fn = currentCaptionsState.filename;
      if (!fn) return alert('Belum ada video yang dipilih!');
      const btn = document.getElementById('btnRegenCaptions');
      if (btn) { btn.disabled = true; btn.innerText = '⏳ MEMBUAT...'; }
      try {
        const res = await fetch('/api/captions/regenerate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ filename: fn })
        });
        const data = await res.json();
        if (data.status === 'success' && data.captions) {
          renderSocialCaptionsPanel(fn, data.captions, data.captions.metadata_text);
        } else {
          alert('Gagal membuat ulang caption: ' + (data.error || 'Unknown'));
        }
      } catch (err) {
        alert('Error: ' + err.message);
      } finally {
        if (btn) { btn.disabled = false; btn.innerText = '🔄 Buat Ulang AI'; }
      }
    }

    function loadPreviewVideo(filename, existingData) {
      const badge = document.getElementById('statusIndicator');
      const msg = document.getElementById('statusMsg');
      badge.className = "status-badge status-done";
      badge.innerText = existingData ? "SELESAI!" : "MEMUTAR DEMO";
      msg.innerText = (existingData ? "Video selesai: " : "Memutar preview video: ") + filename;

      const player = document.getElementById('previewPlayer');
      const placeholder = document.getElementById('previewPlaceholder');
      const dlContainer = document.getElementById('downloadBtnContainer');
      const dlBtn = document.getElementById('downloadBtn');

      player.src = `/api/output/${filename}?t=${Date.now()}`;
      player.style.display = "block";
      placeholder.style.display = "none";
      dlBtn.href = `/api/output/${filename}`;
      dlContainer.style.display = "block";
      if (existingData && (existingData.captions || existingData.metadata_text)) {
        renderSocialCaptionsPanel(filename, existingData.captions, existingData.metadata_text);
      } else {
        fetchAndRenderCaptions(filename);
      }
      player.play();
    }

    function toggleCustomVoiceFields() {
      const mode = document.getElementById('cloneRefVoice').value;
      document.getElementById('customUploadBox').style.display = (mode === 'custom') ? 'block' : 'none';
      document.getElementById('voiceDesignBox').style.display = (mode === 'design') ? 'block' : 'none';
    }

    async function handleCloneVoice(e) {
      e.preventDefault();
      const refVoice = document.getElementById('cloneRefVoice').value;
      const text = document.getElementById('cloneText').value;
      const language = document.getElementById('cloneLanguage').value;
      const speed = parseFloat(document.getElementById('cloneSpeed').value);
      const numSteps = parseInt(document.getElementById('cloneSteps').value, 10);
      const btn = document.getElementById('btnCloneSubmit');
      btn.disabled = true;
      btn.innerText = "⏳ MEMPROSES VIA VOICESTUDIO OMNIVOICE (GPU)...";

      try {
        let res;
        if (refVoice === 'custom') {
          const fileInput = document.getElementById('cloneCustomFile');
          if (!fileInput.files || !fileInput.files.length) {
            alert('Pilih file audio referensi terlebih dahulu!');
            btn.disabled = false;
            btn.innerText = "🎙️ GENERATE SUARA VIA VOICESTUDIO (GPU CUDA)";
            return;
          }
          const formData = new FormData();
          formData.append('ref_file', fileInput.files[0]);
          formData.append('ref_text', document.getElementById('cloneCustomRefText').value || '');
          formData.append('text', text);
          formData.append('language', language);
          formData.append('speed', String(speed));
          formData.append('num_step', String(numSteps));
          res = await fetch('/api/anime/clone_voice_custom', {
            method: 'POST',
            body: formData
          });
        } else {
          const instruct = (refVoice === 'design') ? document.getElementById('cloneDesignInstruct').value : null;
          res = await fetch('/api/anime/clone_voice', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ref_voice: refVoice,
              text: text,
              language: language,
              speed: speed,
              num_step: numSteps,
              instruct: instruct
            })
          });
        }
        const data = await res.json();
        if (data.status === 'success') {
          const card = document.getElementById('cloneResultCard');
          const audio = document.getElementById('cloneResultAudio');
          audio.src = data.url + '?t=' + Date.now();
          card.style.display = 'block';
          audio.play();
          btn.innerText = "✅ SUARA VOICESTUDIO BERHASIL DIGENERATE!";
        } else {
          alert('Gagal: ' + (data.error || 'Terjadi kesalahan'));
          btn.innerText = "COBA LAGI";
        }
      } catch (err) {
        alert('Error: ' + err.message);
        btn.innerText = "COBA LAGI";
      } finally {
        btn.disabled = false;
      }
    }

    async function handleRenderTekotok() {
      const badge = document.getElementById('statusIndicator');
      const msg = document.getElementById('statusMsg');
      badge.className = "status-badge status-rendering";
      badge.innerText = "MERENDER LUX ANIMATION";
      msg.innerText = "Remotion GPU (RTX 3050 Direct3D ANGLE) sedang merender Kartun 2D Tekotok...";

      try {
        const res = await fetch('/api/anime/render_tekotok', { method: 'POST' });
        const data = await res.json();
        if (data.status === 'success') {
          loadPreviewVideo(data.filename);
        } else {
          alert('Gagal render: ' + (data.error || 'Unknown'));
        }
      } catch (err) {
        alert('Error: ' + err.message);
      }
    }

    async function handleRenderViralMotion() {
      const badge = document.getElementById('statusIndicator');
      const msg = document.getElementById('statusMsg');
      badge.className = "status-badge status-rendering";
      badge.innerText = "MERENDER MASTERPIECE";
      msg.innerText = "Remotion GPU (RTX 3050 Direct3D ANGLE) sedang merender Viral Motion Video...";

      try {
        const res = await fetch('/api/anime/render_viral_motion', { method: 'POST' });
        const data = await res.json();
        if (data.status === 'success') {
          loadPreviewVideo(data.filename);
        } else {
          alert('Gagal render: ' + (data.error || 'Unknown'));
        }
      } catch (err) {
        alert('Error: ' + err.message);
      }
    }

    async function handleRenderCartoon() {
      const badge = document.getElementById('statusIndicator');
      const msg = document.getElementById('statusMsg');
      badge.className = "status-badge status-rendering";
      badge.innerText = "MERENDER ANIMASI";
      msg.innerText = "Remotion GPU hardware acceleration sedang merender kartun...";

      try {
        const res = await fetch('/api/anime/render_cartoon', { method: 'POST' });
        const data = await res.json();
        if (data.status === 'success') {
          loadPreviewVideo(data.filename);
        } else {
          alert('Gagal render: ' + (data.error || 'Unknown'));
        }
      } catch (err) {
        alert('Error: ' + err.message);
      }
    }

    let storyScenes = [
      { character: 'raka', sceneStyle: 'cafe', mood: 'happy', camera: 'medium', prop: 'coffee', dialog: 'Woi dengerin! Ada kejadian kocak nih soal Dito yang lupa bayar kopi!' },
      { character: 'dito', sceneStyle: 'office', mood: 'panic', camera: 'closeup', prop: 'phone', dialog: 'Aduh gawat! Saldo gua nol lagi, gimana nih ditagih Bang Kael?!' },
      { character: 'kael', sceneStyle: 'viral_action', mood: 'angry', camera: 'dramatic_zoom', prop: 'money', dialog: 'Dito! Jangan kabur kau! Bayar tagihanmu sekarang juga!' }
    ];

    function renderStoryScenes() {
      const box = document.getElementById('storyScenesList');
      if (!box) return;
      box.innerHTML = '';
      storyScenes.forEach((sc, idx) => {
        const card = document.createElement('div');
        card.style.cssText = 'background: rgba(0,0,0,0.45); border: 1px solid rgba(255,255,255,0.12); border-radius: 12px; padding: 12px;';
        card.innerHTML = `
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px;">
            <span style="font-size: 12px; font-weight: 800; color: #E9D5FF;">🎞️ SCENE ${idx + 1}</span>
            <button type="button" onclick="removeStoryScene(${idx})" style="background: rgba(239,68,68,0.18); border: 1px solid rgba(239,68,68,0.4); color: #FCA5A5; padding: 2px 8px; border-radius: 6px; font-size: 11px; cursor: pointer;">🗑️ Hapus</button>
          </div>
          <div class="story-scene-grid-3" style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; margin-bottom: 8px;">
            <select onchange="storyScenes[${idx}].character=this.value" style="padding: 8px 10px; font-size: 12px;">
              <option value="raka" ${sc.character==='raka'?'selected':''}>🧢 Raka (Sarkas)</option>
              <option value="dito" ${sc.character==='dito'?'selected':''}>🤓 Dito (Polos/Panik)</option>
              <option value="kael" ${sc.character==='kael'?'selected':''}>🧥 Bang Kael (Tegas)</option>
            </select>
              <select onchange="podcastScenes[${idx}].coStar=this.value;renderPodcastScenes()" style="padding:4px 8px; font-size:11px; border-radius:6px;">
                <option value="none" ${(sc.coStar||'none')==='none'?'selected':''}>Lawan Main: Sendirian (Solo)</option>
                <option value="raka" ${sc.coStar==='raka'?'selected':''}>Lawan Main: Raka</option>
                <option value="dimas" ${sc.coStar==='dimas'?'selected':''}>Lawan Main: Dimas</option>
                <option value="dito" ${sc.coStar==='dito'?'selected':''}>Lawan Main: Dito</option>
                <option value="sari" ${sc.coStar==='sari'?'selected':''}>Lawan Main: Sari</option>
                <option value="kael" ${sc.coStar==='kael'?'selected':''}>Lawan Main: Bang Kael</option>
              </select>
            <select onchange="storyScenes[${idx}].sceneStyle=this.value" style="padding: 8px 10px; font-size: 12px;">
              <option value="podcast_studio" ${sc.sceneStyle==='podcast_studio'?'selected':''}>🎙️ Studio Podcast (ON AIR)</option>
              <option value="room" ${sc.sceneStyle==='room'?'selected':''}>🏠 Ruang Santai</option>
              <option value="cafe" ${sc.sceneStyle==='cafe'?'selected':''}>☕ Kafe / Warung</option>
              <option value="office" ${sc.sceneStyle==='office'?'selected':''}>🏢 Kantor / Studio</option>
              <option value="cyber_grid" ${sc.sceneStyle==='cyber_grid'?'selected':''}>⚡ Cyberpunk</option>
              <option value="viral_action" ${sc.sceneStyle==='viral_action'?'selected':''}>🔥 Aksi Klimaks</option>
            </select>
            <select onchange="storyScenes[${idx}].mood=this.value" style="padding: 8px 10px; font-size: 12px;">
              <option value="normal" ${sc.mood==='normal'?'selected':''}>😊 Normal</option>
              <option value="happy" ${sc.mood==='happy'?'selected':''}>😄 Senang</option>
              <option value="panic" ${sc.mood==='panic'?'selected':''}>😱 Panik</option>
              <option value="angry" ${sc.mood==='angry'?'selected':''}>😡 Marah</option>
            </select>
          </div>
          <div class="story-scene-grid-3" style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; margin-bottom: 8px;">
            <select onchange="storyScenes[${idx}].camera=this.value" style="padding: 7px 10px; font-size: 11.5px;">
              <option value="medium" ${(sc.camera||'medium')==='medium'?'selected':''}>🎥 Kamera: Medium Shot</option>
              <option value="closeup" ${sc.camera==='closeup'?'selected':''}>🔍 Kamera: Close-Up Reaksi</option>
              <option value="dramatic_zoom" ${sc.camera==='dramatic_zoom'?'selected':''}>🎬 Kamera: Dramatic Zoom</option>
            </select>
            <select onchange="storyScenes[${idx}].prop=this.value" style="padding: 7px 10px; font-size: 11.5px;">
              <option value="none" ${(sc.prop||'none')==='none'?'selected':''}>🎭 Properti: Kosong</option>
              <option value="coffee" ${sc.prop==='coffee'?'selected':''}>☕ Properti: Gelas Kopi</option>
              <option value="phone" ${sc.prop==='phone'?'selected':''}>📱 Properti: HP</option>
              <option value="money" ${sc.prop==='money'?'selected':''}>💵 Properti: Uang</option>
              <option value="idea" ${sc.prop==='idea'?'selected':''}>💡 Properti: Lampu Ide</option>
            </select>
          </div>
          <div class="story-scene-grid-2" style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 8px;">
            <select onchange="storyScenes[${idx}].coStar=this.value" style="padding: 7px 10px; font-size: 11.5px;">
              <option value="none" ${(sc.coStar||'none')==='none'?'selected':''}>👤 Lawan Main: Sendirian</option>
              <option value="raka" ${sc.coStar==='raka'?'selected':''}>🧢 Lawan Main: Raka</option>
              <option value="dito" ${sc.coStar==='dito'?'selected':''}>🤓 Lawan Main: Dito</option>
              <option value="kael" ${sc.coStar==='kael'?'selected':''}>🧥 Lawan Main: Bang Kael</option>
            </select>
            <select onchange="storyScenes[${idx}].sceneEffect=this.value" style="padding: 7px 10px; font-size: 11.5px;">
              <option value="none" ${(sc.sceneEffect||'none')==='none'?'selected':''}>✨ Efek Latar: Normal</option>
              <option value="smoke" ${sc.sceneEffect==='smoke'?'selected':''}>💨 Efek Latar: Asap Mengepul</option>
              <option value="fire" ${sc.sceneEffect==='fire'?'selected':''}>🔥 Efek Latar: Mesin Kebakar + Asap</option>
              <option value="sparks" ${sc.sceneEffect==='sparks'?'selected':''}>⚡ Efek Latar: Percikan Listrik</option>
              <option value="confetti" ${sc.sceneEffect==='confetti'?'selected':''}>🎉 Efek Latar: Konfeti</option>
            </select>
          </div>
          <textarea oninput="storyScenes[${idx}].dialog=this.value" style="min-height: 58px; padding: 8px 10px; font-size: 13px;">${sc.dialog}</textarea>
        `;
        box.appendChild(card);
      });
    }

    function addStoryScene() {
      storyScenes.push({ character: 'raka', sceneStyle: 'room', mood: 'normal', camera: 'medium', prop: 'none', dialog: 'Lanjutan cerita berikutnya...' });
      renderStoryScenes();
    }

    function removeStoryScene(idx) {
      if (storyScenes.length <= 1) return alert('Minimal harus ada 1 scene!');
      storyScenes.splice(idx, 1);
      renderStoryScenes();
    }

    let savedProjectsCache = [];
    async function loadStoryProjectsList() {
      try {
        const res = await fetch('/api/anime/projects');
        const data = await res.json();
        savedProjectsCache = data.projects || [];
        const sel = document.getElementById('storyProjectsSelect');
        if (!sel) return;
        sel.innerHTML = '<option value="">-- Muat Project --</option>';
        savedProjectsCache.forEach((p, idx) => {
          const opt = document.createElement('option');
          opt.value = String(idx);
          opt.innerText = `${p.title} (${p.scene_count} scene)`;
          sel.appendChild(opt);
        });
      } catch (e) {}
    }

    function loadSelectedStoryProject() {
      const idx = document.getElementById('storyProjectsSelect').value;
      if (idx === '') return;
      const proj = savedProjectsCache[parseInt(idx, 10)];
      if (!proj) return;
      document.getElementById('storyTitle').value = proj.title;
      storyScenes = proj.scenes;
      renderStoryScenes();
    }

    async function saveStoryProject() {
      const title = (document.getElementById('storyTitle').value || '').trim() || 'PROJECT ANIMASI';
      const res = await fetch('/api/anime/save_project', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, scenes: storyScenes })
      });
      const data = await res.json();
      if (data.status === 'success') {
        await loadStoryProjectsList();
        alert('✅ Project "' + title + '" berhasil disimpan!');
      }
    }

    async function generateAnimeStoryboard() {
      const idea = document.getElementById('storyIdea').value;
      const genre = document.getElementById('storyGenre').value || 'comedy';
      const numScenes = Math.max(2, Math.min(40, parseInt(document.getElementById('storyCount').value || '4', 10) || 4));
      const castPair = document.getElementById('storyCastPair')?.value || 'auto';
      const tone = document.getElementById('storyTone')?.value || 'tongkrongan';
      const socialIssue = document.getElementById('storySocialIssue')?.value || '';
      const aiModel = document.getElementById('storyAiModel')?.value || 'openai/gpt-oss-120b';
      if (!idea.trim()) return alert('Masukkan ide cerita terlebih dahulu!');

      const btn = document.getElementById('btnStoryAiGen');
      const badge = document.getElementById('storyAiBadge');
      if (btn) {
        btn.disabled = true;
        btn.innerText = '⏳ MENYUSUN CERITA...';
      }
      if (badge) {
        badge.style.display = 'block';
        badge.style.color = '#38BDF8';
        badge.innerText = `🤖 AI Sutradara (${aiModel}) sedang menyusun Story Bible, alur sebab-akibat & dialog...`;
      }

      try {
        const res = await fetch('/api/anime/storyboard', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idea, genre, num_scenes: numScenes, cast_pair: castPair, tone, social_issue: socialIssue, ai_model: aiModel })
        });
        const data = await res.json();
        if (res.ok && data.status === 'success') {
          document.getElementById('storyTitle').value = data.title;
          storyScenes = data.scenes;
          renderStoryScenes();
          if (badge) {
            badge.style.display = 'block';
            badge.style.color = data.ai_powered ? '#4ADE80' : '#FBBF24';
            badge.innerText = data.ai_powered
              ? `✅ Jalan cerita & seluruh setting scene disusun otomatis oleh AI (${data.model || '9router'})!`
              : '⚡ Disusun oleh template lokal (AI 9router sedang tidak aktif).';
          }
          return true;
        }
        if (badge) {
          badge.style.color = '#F87171';
          badge.innerText = `❌ Gagal menyusun cerita: ${data.error || data.detail || 'Respons tidak valid'}`;
        }
        return false;
      } catch (err) {
        if (badge) {
          badge.style.color = '#F87171';
          badge.innerText = `❌ Gagal menghubungi server: ${err.message}`;
        }
        return false;
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.innerText = '✨ BUAT JALAN CERITA';
        }
      }
    }

    async function autoGenerateAndRenderStory() {
      const btn = document.getElementById('btnAutoStoryRender');
      setLoading(btn, "🤖 AI MENYUSUN CERITA & MERENDER FILM...");
      try {
        const ok = await generateAnimeStoryboard();
        if (!ok) {
          btn.disabled = false;
          btn.innerText = "⚡ AI BUAT CERITA & LANGSUNG RENDER";
          return;
        }
        const title = (document.getElementById('storyTitle').value || '').trim() || 'FILM ANIMASI 2D';
        const aspect_ratio = (document.getElementById('storyAspectRatio')?.value || '9:16');
        const studio_theme = (document.getElementById('storyStudioTheme')?.value || 'warm');
        const res = await fetch('/api/anime/render_story', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title, scenes: storyScenes, aspect_ratio, studio_theme })
        });
        const data = await res.json();
        handleRenderResponse(data, btn);
        if (data.status === 'success') {
          btn.innerText = "⚡ AI BUAT CERITA & LANGSUNG RENDER";
        }
      } catch (err) {
        alert('Error: ' + err.message);
        btn.disabled = false;
        btn.innerText = "⚡ AI BUAT CERITA & LANGSUNG RENDER";
      }
    }

    async function handleRenderAnimeStory() {
      const title = (document.getElementById('storyTitle').value || '').trim() || 'FILM ANIMASI 2D';
      const aspect_ratio = (document.getElementById('storyAspectRatio')?.value || '9:16');
      const studio_theme = (document.getElementById('storyStudioTheme')?.value || 'warm');
      const btn = document.getElementById('btnRenderStory');
      setLoading(btn, `🎬 MERENDER FILM (${storyScenes.length} SCENE) VIA VOICESTUDIO & REMOTION...`);
      try {
        const res = await fetch('/api/anime/render_story', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title, scenes: storyScenes, aspect_ratio, studio_theme })
        });
        const data = await res.json();
        handleRenderResponse(data, btn);
      } catch (err) {
        alert('Error: ' + err.message);
        btn.disabled = false;
        btn.innerText = "🎬 RENDER FILM ANIMASI MULTI-SCENE SEKARANG";
      }
    }

    // --- DEDICATED PODCAST BERITA (RAKA) TAB LOGIC ---
    let podcastScenes = [
      { id: 1, character: 'raka', coStar: 'dito', sceneStyle: 'podcast_studio', mood: 'normal', camera: 'medium', prop: 'none', dialog: 'Selamat datang di Podcast Raka! Hari ini kita bedah isu ekonomi dan kenaikan harga pokok yang bikin masyarakat resah.' },
      { id: 2, character: 'dito', coStar: 'raka', sceneStyle: 'podcast_studio', mood: 'panic', camera: 'closeup', prop: 'idea', dialog: 'Bener banget Raka! Data lapangan nunjukin daya beli anak muda dan UMKM makin tertekan bulan ini!' },
      { id: 3, character: 'raka', coStar: 'dito', sceneStyle: 'podcast_studio', mood: 'happy', camera: 'dramatic_zoom', prop: 'none', dialog: 'Nah, menurut kalian gimana? Tulis pendapat kalian di kolom komentar dan jangan lupa subscribe untuk update berita selanjutnya!' }
    ];

    function _escAttr(v) {
      return String(v || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function toggleSegNewsClip(idx) {
      const sc = podcastScenes[idx];
      if (!sc) return;
      if (sc.newsClip) {
        sc.newsClip = null;
      } else {
        const srcRaw = (document.getElementById('podSources')?.value || '').split(',')[0].trim();
        const dlg = (sc.dialog || '').trim();
        sc.newsClip = {
          source: (srcRaw || 'LAPORAN UTAMA').toUpperCase(),
          headline: (sc.overlayText || dlg.slice(0, 48) || 'Fakta Utama Episode').trim(),
          highlight: dlg.slice(0, 115),
          date: 'DESEMBER 2026',
        };
      }
      renderPodcastScenes();
    }

    function toggleSegChartData(idx) {
      const sc = podcastScenes[idx];
      if (!sc) return;
      if (sc.chartData) {
        sc.chartData = null;
      } else {
        sc.chartData = {
          type: 'bar',
          title: (sc.overlayText || 'PERBANDINGAN DATA').toUpperCase().slice(0, 30),
          delta: '+15%',
          items: [
            { label: '2024', value: 100, display: '100', highlight: false },
            { label: '2026', value: 135, display: '135', highlight: true },
          ],
        };
      }
      renderPodcastScenes();
    }

    function formatChartItemsInput(chartData) {
      if (!chartData || !Array.isArray(chartData.items)) return '';
      return chartData.items
        .map((it) => `${it.label || ''}:${it.display ?? it.value ?? 0}${it.highlight ? '*' : ''}`)
        .join(', ');
    }

    function updateSegChartItems(idx, rawStr) {
      const sc = podcastScenes[idx];
      if (!sc || !sc.chartData) return;
      const items = String(rawStr || '')
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean)
        .slice(0, 4)
        .map((part) => {
          const isHl = part.endsWith('*');
          const clean = isHl ? part.slice(0, -1).trim() : part;
          const [lblRaw, valRaw] = clean.split(':').map((x) => (x || '').trim());
          const numMatch = String(valRaw || '0').replace(/,/g, '.').match(/-?\d+(?:\.\d+)?/);
          const valNum = numMatch ? parseFloat(numMatch[0]) : 0;
          return {
            label: lblRaw || 'ITEM',
            value: isNaN(valNum) ? 0 : valNum,
            display: valRaw || String(valNum),
            highlight: isHl,
          };
        });
      if (items.length >= 2) {
        sc.chartData.items = items;
        savePodcastDraftToLocal();
      }
    }

    function renderPodcastScenes() {
      const box = document.getElementById('podScenesList');
      if (!box) return;
      box.innerHTML = '';
      if (!podcastScenes.length) {
        box.innerHTML = '<div style="padding:14px; text-align:center; font-size:12px; color:rgba(255,255,255,0.5); border:1px dashed rgba(255,255,255,0.15); border-radius:10px;">Belum ada segmen. Klik <b>➕ Tambah Segmen</b> di bawah atau <b>Upload JSON</b>.</div>';
        savePodcastDraftToLocal();
        return;
      }
      podcastScenes.forEach((sc, idx) => {
        const hasNc = Boolean(sc.newsClip && (sc.newsClip.headline || sc.newsClip.source));
        const hasCd = Boolean(sc.chartData && Array.isArray(sc.chartData.items));
        const div = document.createElement('div');
        div.style.cssText = 'background: rgba(15,23,42,0.8); border: 1px solid rgba(245,158,11,0.35); border-radius: 12px; padding: 12px;';
        div.innerHTML = `
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; gap:8px; flex-wrap:wrap;">
            <span style="font-weight:800; color:#FBBF24; font-size:12px;">SEGMEN #${idx + 1} ${(sc.aiMotion && sc.aiMotion.svgCode) ? `<span style="margin-left:6px;background:rgba(16,185,129,0.22);color:#6EE7B7;border:1px solid rgba(16,185,129,0.5);padding:2px 7px;border-radius:999px;font-size:10px;">AI SVG: ${sc.aiMotion.title || "MOTION"} <a href="javascript:void(0)" onclick="podcastScenes[${idx}].aiMotion=null;renderPodcastScenes();" style="color:#FCA5A5;text-decoration:none;margin-left:4px;">×</a></span>` : ""}</span>
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              <select onchange="podcastScenes[${idx}].character=this.value;savePodcastDraftToLocal()" style="padding:4px 8px; font-size:11px; border-radius:6px;">
                <option value="raka" ${sc.character==='raka'?'selected':''}>🧢 Raka (Host)</option>
                <option value="dimas" ${sc.character==='dimas'?'selected':''}>😎 Dimas (Co-Host)</option>
                <option value="dito" ${sc.character==='dito'?'selected':''}>🤓 Dito (Co-Host)</option>
                <option value="sari" ${sc.character==='sari'?'selected':''}>👩 Sari (Guest)</option>
                <option value="kael" ${sc.character==='kael'?'selected':''}>🧥 Bang Kael</option>
              </select>
              <select onchange="podcastScenes[${idx}].mood=this.value" style="padding:4px 8px; font-size:11px; border-radius:6px;">
                <option value="normal" ${sc.mood==='normal'?'selected':''}>😐 Serius / Netral</option>
                <option value="happy" ${sc.mood==='happy'?'selected':''}>😄 Antusias</option>
                <option value="panic" ${sc.mood==='panic'?'selected':''}>😱 Kaget / Mendesak</option>
                <option value="angry" ${sc.mood==='angry'?'selected':''}>😠 Debat Panas</option>
              </select>
              <select onchange="podcastScenes[${idx}].camera=this.value" style="padding:4px 8px; font-size:11px; border-radius:6px;">
                <option value="medium" ${sc.camera==='medium'?'selected':''}>${sc.coStar==='none' ? 'Medium (Solo)' : 'Two-Host'}</option>
                <option value="closeup" ${sc.camera==='closeup'?'selected':''}>🔍 Close-Up</option>
                <option value="dramatic_zoom" ${sc.camera==='dramatic_zoom'?'selected':''}>⚡ Dramatic Zoom</option>
              </select>
              <button type="button" onclick="podcastScenes.splice(${idx},1);renderPodcastScenes()" style="background:#EF4444;color:#fff;border:none;border-radius:6px;padding:4px 8px;font-size:11px;cursor:pointer;">🗑️</button>
            </div>
          </div>
          <textarea rows="2" oninput="podcastScenes[${idx}].dialog=this.value;savePodcastDraftToLocal()" style="width:100%;font-size:12.5px;">${sc.dialog || ''}</textarea>
          <div style="display:flex; align-items:center; gap:6px; margin-top:6px; flex-wrap:wrap;">
            <span style="font-size:10.5px; font-weight:700; color:#94A3B8; white-space:nowrap;">🏷️ Kartu Teks:</span>
            <input type="text" value="${_escAttr(sc.overlayText || '')}" placeholder="Otomatis dari dialog (kosongkan jika tidak perlu)" oninput="podcastScenes[${idx}].overlayText=this.value;savePodcastDraftToLocal()" style="flex:1; min-width:150px; padding:5px 9px; font-size:11.5px; border-radius:7px; background:rgba(2,6,23,0.65); border:1px solid rgba(148,163,184,0.28); color:#E2E8F0;" />
            <button type="button" onclick="toggleSegNewsClip(${idx})" style="padding:5px 9px; font-size:10.5px; font-weight:800; border-radius:7px; cursor:pointer; border:1px solid ${hasNc ? '#F59E0B' : 'rgba(148,163,184,0.35)'}; background:${hasNc ? 'rgba(245,158,11,0.2)' : 'rgba(255,255,255,0.06)'}; color:${hasNc ? '#FDE68A' : '#CBD5E1'};">${hasNc ? '📰 Berita Aktif ×' : '+ 📰 Berita'}</button>
            <button type="button" onclick="toggleSegChartData(${idx})" style="padding:5px 9px; font-size:10.5px; font-weight:800; border-radius:7px; cursor:pointer; border:1px solid ${hasCd ? '#38BDF8' : 'rgba(148,163,184,0.35)'}; background:${hasCd ? 'rgba(56,189,248,0.2)' : 'rgba(255,255,255,0.06)'}; color:${hasCd ? '#BAE6FD' : '#CBD5E1'};">${hasCd ? '📊 Grafik Aktif ×' : '+ 📊 Grafik'}</button>
          </div>
          ${hasNc ? `
            <div style="margin-top:8px; background:rgba(30,27,20,0.75); border:1px solid rgba(245,158,11,0.45); border-radius:9px; padding:8px 10px; display:grid; grid-template-columns:1fr 1fr; gap:6px;">
              <input type="text" value="${_escAttr(sc.newsClip.source || '')}" placeholder="Sumber Media (mis. CNBC)" oninput="podcastScenes[${idx}].newsClip.source=this.value;savePodcastDraftToLocal()" style="padding:5px 8px; font-size:11px; border-radius:6px; background:rgba(2,6,23,0.65); border:1px solid rgba(245,158,11,0.3); color:#FDE68A;" />
              <input type="text" value="${_escAttr(sc.newsClip.date || '')}" placeholder="Tanggal (mis. DESEMBER 2026)" oninput="podcastScenes[${idx}].newsClip.date=this.value;savePodcastDraftToLocal()" style="padding:5px 8px; font-size:11px; border-radius:6px; background:rgba(2,6,23,0.65); border:1px solid rgba(245,158,11,0.3); color:#E2E8F0;" />
              <input type="text" value="${_escAttr(sc.newsClip.headline || '')}" placeholder="Judul Berita Singkat" oninput="podcastScenes[${idx}].newsClip.headline=this.value;savePodcastDraftToLocal()" style="grid-column:span 2; padding:5px 8px; font-size:11.5px; font-weight:700; border-radius:6px; background:rgba(2,6,23,0.65); border:1px solid rgba(245,158,11,0.3); color:#fff;" />
              <input type="text" value="${_escAttr(sc.newsClip.highlight || '')}" placeholder="Kalimat Stabilo Kuning (Fakta Inti)" oninput="podcastScenes[${idx}].newsClip.highlight=this.value;podcastScenes[${idx}].newsClip.quote=this.value;savePodcastDraftToLocal()" style="grid-column:span 2; padding:5px 8px; font-size:11px; border-radius:6px; background:rgba(2,6,23,0.65); border:1px solid rgba(245,158,11,0.3); color:#FEF08A;" />
            </div>
          ` : ''}
          ${hasCd ? `
            <div style="margin-top:8px; background:rgba(12,25,41,0.75); border:1px solid rgba(56,189,248,0.45); border-radius:9px; padding:8px 10px; display:grid; grid-template-columns:1fr 90px 90px; gap:6px;">
              <input type="text" value="${_escAttr(sc.chartData.title || '')}" placeholder="Judul Grafik" oninput="podcastScenes[${idx}].chartData.title=this.value;savePodcastDraftToLocal()" style="padding:5px 8px; font-size:11px; font-weight:700; border-radius:6px; background:rgba(2,6,23,0.65); border:1px solid rgba(56,189,248,0.3); color:#E0F2FE;" />
              <select onchange="podcastScenes[${idx}].chartData.type=this.value;savePodcastDraftToLocal()" style="padding:5px 6px; font-size:11px; border-radius:6px; background:rgba(2,6,23,0.8); border:1px solid rgba(56,189,248,0.3); color:#BAE6FD;">
                <option value="bar" ${(sc.chartData.type||'bar')==='bar'?'selected':''}>Bar</option>
                <option value="trend" ${sc.chartData.type==='trend'?'selected':''}>Trend</option>
              </select>
              <input type="text" value="${_escAttr(sc.chartData.delta || '')}" placeholder="+15%" oninput="podcastScenes[${idx}].chartData.delta=this.value;savePodcastDraftToLocal()" style="padding:5px 8px; font-size:11px; border-radius:6px; background:rgba(2,6,23,0.65); border:1px solid rgba(56,189,248,0.3); color:#4ADE80;" />
              <input type="text" value="${_escAttr(formatChartItemsInput(sc.chartData))}" placeholder="Data (contoh: 2024:100, 2026:135*)" oninput="updateSegChartItems(${idx}, this.value)" style="grid-column:span 3; padding:5px 8px; font-size:11px; border-radius:6px; background:rgba(2,6,23,0.65); border:1px solid rgba(56,189,248,0.3); color:#E2E8F0;" />
            </div>
          ` : ''}
          ${(sc.aiMotion && sc.aiMotion.svgCode) ? `
            <div style="margin-top:8px; background:#0B1120; border:1px solid ${sc.aiMotion.accentColor || '#10B981'}66; border-radius:10px; padding:10px;">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; gap:8px; flex-wrap:wrap;">
                <span style="font-size:11px; font-weight:800; color:#6EE7B7;">PREVIEW AI SVG (${sc.aiMotion.mode || 'card'}): ${sc.aiMotion.title || 'MOTION'}</span>
                <span style="font-size:10px; color:#94A3B8;">${sc.aiMotion.reason || ''}</span>
              </div>
              <style>${sc.aiMotion.cssKeyframes || ''}</style>
              <style>.aim-preview-box svg { width: 100% !important; height: 100% !important; display: block; }</style><div class="aim-preview-box" style="width:320px; max-width:100%; height:168px; margin:0 auto; overflow:hidden;">
                ${sc.aiMotion.svgCode}
              </div>
            </div>
          ` : ''}

        `;
        box.appendChild(div);
      });
      savePodcastDraftToLocal();
    }

    function getPodCastPairConfig() {
      const pair = document.getElementById('podCastPair')?.value || 'raka_dimas';
      if (pair.startsWith('solo_')) {
        const soloChar = pair.replace('solo_', '');
        return { isSolo: true, soloChar, c1: soloChar, c2: 'none' };
      }
      const parts = pair.split('_');
      const c1 = parts.length === 2 ? parts[0] : 'raka';
      const c2 = parts.length === 2 ? parts[1] : 'dimas';
      return { isSolo: false, soloChar: null, c1, c2 };
    }

    function onPodCastPairChange() {
      const cfg = getPodCastPairConfig();
      if (cfg.isSolo) {
        podcastScenes = podcastScenes.map((sc) => ({
          ...sc,
          character: cfg.soloChar,
          coStar: 'none',
        }));
      } else {
        podcastScenes = podcastScenes.map((sc, i) => {
          const ch = (i % 2 === 0) ? cfg.c1 : cfg.c2;
          const co = (ch === cfg.c1) ? cfg.c2 : cfg.c1;
          return { ...sc, character: ch, coStar: co };
        });
      }
      renderPodcastScenes();
    }

    function clearAllPodcastScenes() {
      if (!podcastScenes.length) return;
      if (!confirm(`Hapus semua (${podcastScenes.length}) segmen?`)) return;
      podcastScenes = [];
      renderPodcastScenes();
    }

    function addPodcastScene() {
      const cfg = getPodCastPairConfig();
      const chosenStyle = document.getElementById('podSceneStyle')?.value || 'podcast_studio';
      const sceneStyle = chosenStyle === 'auto' ? 'podcast_studio' : chosenStyle;
      if (cfg.isSolo) {
        podcastScenes.push({
          id: podcastScenes.length + 1,
          character: cfg.soloChar,
          coStar: 'none',
          sceneStyle,
          mood: 'normal',
          camera: 'medium',
          prop: 'none',
          dialog: 'Tambahkan poin berita atau narasi solo di sini...'
        });
      } else {
        const last = podcastScenes[podcastScenes.length - 1];
        const nextChar = last && last.character === cfg.c1 ? cfg.c2 : cfg.c1;
        podcastScenes.push({
          id: podcastScenes.length + 1,
          character: nextChar,
          coStar: nextChar === cfg.c1 ? cfg.c2 : cfg.c1,
          sceneStyle,
          mood: 'normal',
          camera: 'medium',
          prop: 'none',
          dialog: 'Tambahkan poin berita atau tanggapan di sini...'
        });
      }
      renderPodcastScenes();
      const lastCard = document.getElementById('podScenesList')?.lastElementChild;
      const addBtn = document.getElementById('btnAddPodcastScene');
      if (addBtn) {
        addBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      } else if (lastCard) {
        lastCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
      const ta = lastCard && lastCard.querySelector('textarea');
      if (ta) ta.focus({ preventScroll: true });
    }

    const POD_DRAFT_KEY = 'podkabar_autosave_v1';

    function collectPodcastProjectState() {
      return {
        version: 1,
        savedAt: new Date().toISOString(),
        settings: {
          idea: document.getElementById('podIdea')?.value || '',
          tone: document.getElementById('podTone')?.value || 'storytelling',
          minDuration: document.getElementById('podMinDuration')?.value || '60',
          count: document.getElementById('podCount')?.value || '8',
          castPair: document.getElementById('podCastPair')?.value || 'raka_dimas',
          studioTheme: document.getElementById('podStudioTheme')?.value || 'futuristic',
          sceneStyle: document.getElementById('podSceneStyle')?.value || 'podcast_studio',
          bgmMood: document.getElementById('podBgmMood')?.value || 'tension',
          aspectRatio: document.getElementById('podAspectRatio')?.value || '9:16',
          aiModel: document.getElementById('podAiModel')?.value || 'openai/gpt-oss-120b',
          title: document.getElementById('podTitle')?.value || 'PODKABAR: ISU TERBARU',
          channelName: document.getElementById('podChannelName')?.value || 'PODKABAR',
          watermark: document.getElementById('podWatermark')?.value || '',
          sources: (document.getElementById('podSources')?.value || '').split(',').map(s => s.trim()).filter(Boolean),
          cleanMode: Boolean(document.getElementById('podCleanMode')?.checked),
        },
        scenes: podcastScenes,
      };
    }

    function applyPodcastProjectState(data) {
      if (!data || !Array.isArray(data.scenes) || !data.scenes.length) return false;
      const st = data.settings || {};
      const setVal = (id, v) => { const el = document.getElementById(id); if (el && v !== undefined && v !== null) el.value = String(v); };
      setVal('podIdea', st.idea);
      setVal('podTone', st.tone);
      setVal('podMinDuration', st.minDuration);
      setVal('podCount', st.count);
      setVal('podCastPair', st.castPair);
      setVal('podStudioTheme', st.studioTheme);
      setVal('podSceneStyle', st.sceneStyle);
      setVal('podBgmMood', st.bgmMood);
      setVal('podAspectRatio', st.aspectRatio);
      setVal('podAiModel', st.aiModel);
      setVal('podTitle', st.title);
      setVal('podChannelName', st.channelName);
      setVal('podWatermark', st.watermark);
      const rawSrc = Array.isArray(st.sources) ? st.sources : (Array.isArray(data.sources) ? data.sources : []);
      setVal('podSources', rawSrc.join(', '));
      const cm = document.getElementById('podCleanMode');
      if (cm && typeof st.cleanMode === 'boolean') cm.checked = st.cleanMode;
      podcastScenes = data.scenes;
      return true;
    }

    function savePodcastDraftToLocal() {
      try {
        localStorage.setItem(POD_DRAFT_KEY, JSON.stringify(collectPodcastProjectState()));
      } catch (e) {}
    }

    function restorePodcastDraftFromLocal() {
      try {
        const raw = localStorage.getItem(POD_DRAFT_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (applyPodcastProjectState(parsed)) {
          const badge = document.getElementById('podAiBadge');
          if (badge) {
            badge.style.display = 'block';
            badge.innerText = `💾 Draft terakhir dipulihkan otomatis (${parsed.scenes.length} segmen).`;
          }
        }
      } catch (e) {}
    }

    function downloadPodcastJson() {
      const state = collectPodcastProjectState();
      const safeName = (state.settings.title || 'podkabar_project').replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'podkabar_project';
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${safeName}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    }

    function importPodcastJson(event) {
      const file = event?.target?.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || '{}'));
          const normalized = Array.isArray(parsed) ? { scenes: parsed } : parsed;
          if (!applyPodcastProjectState(normalized)) {
            alert('Format JSON tidak valid atau tidak berisi array scenes!');
            return;
          }
          renderPodcastScenes();
          const badge = document.getElementById('podAiBadge');
          if (badge) {
            badge.style.display = 'block';
            badge.innerText = `📂 Project "${file.name}" berhasil dimuat (${podcastScenes.length} segmen + semua setting terisi otomatis)!`;
          }
        } catch (err) {
          alert('Gagal membaca file JSON: ' + err.message);
        } finally {
          event.target.value = '';
        }
      };
      reader.readAsText(file);
    }

    restorePodcastDraftFromLocal();
    renderPodcastScenes();

    function onPodDurationChange() {
      const dur = parseInt(document.getElementById('podMinDuration')?.value || '60', 10);
      const cntEl = document.getElementById('podCount');
      if (cntEl) cntEl.value = dur >= 360 ? 52 : dur >= 300 ? 44 : dur >= 180 ? 26 : dur >= 90 ? 12 : dur >= 60 ? 8 : 4;
    }

    async function generatePodcastNewsScript() {
      const idea = (document.getElementById('podIdea')?.value || '').trim();
      if (!idea) {
        alert('Masukkan topik berita terlebih dahulu!');
        return false;
      }
      const minDuration = parseInt(document.getElementById('podMinDuration')?.value || '60', 10) || 60;
      const numScenes = Math.max(2, Math.min(60, parseInt(document.getElementById('podCount')?.value || '8', 10) || 8));
      const castPair = document.getElementById('podCastPair')?.value || 'raka_dito';
      const tone = document.getElementById('podTone')?.value || 'tongkrongan';
      const aiModel = document.getElementById('podAiModel')?.value || 'openai/gpt-oss-120b';
      const channelName = (document.getElementById('podChannelName')?.value || 'PODKABAR').trim().toUpperCase();
      const btn = document.getElementById('btnPodAiGen');
      const badge = document.getElementById('podAiBadge');
      if (btn) {
        btn.disabled = true;
        btn.innerText = '⏳ MENYUSUN BERITA...';
      }
      if (badge) {
        badge.style.display = 'block';
        badge.style.color = '#38BDF8';
        badge.innerText = `🤖 AI (${aiModel}) sedang menyusun naskah podcast berita berbobot (target >=${minDuration} detik, ${numScenes} segmen)...`;
      }
      try {
        const res = await fetch('/api/anime/storyboard', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idea, genre: 'podcast', num_scenes: numScenes, cast_pair: castPair, tone, min_duration_sec: minDuration, ai_model: aiModel })
        });
        const data = await res.json();
        if (res.ok && data.status === 'success' && Array.isArray(data.scenes) && data.scenes.length > 0) {
          let titleOut = data.title || 'PODCAST BERITA';
          if (channelName && channelName !== 'PODCAST RAKA') {
            titleOut = titleOut.replace(/^PODCAST RAKA[:\s]*/i, `${channelName}: `);
          }
          document.getElementById('podTitle').value = titleOut;
          const chosenStyle = document.getElementById('podSceneStyle')?.value || 'podcast_studio';
          const soloRot = ['office', 'room', 'cafe', 'podcast_studio'];
          podcastScenes = data.scenes.map((s, i) => ({ ...s, sceneStyle: chosenStyle === 'auto' ? soloRot[i % soloRot.length] : chosenStyle }));
          renderPodcastScenes();
          const est = data.estimated_sec ? ` (~${data.estimated_sec} detik)` : '';
          if (badge) {
            badge.style.display = 'block';
            badge.style.color = data.ai_powered ? '#4ADE80' : '#FBBF24';
            badge.innerText = data.ai_powered
              ? `✅ Naskah berita ${podcastScenes.length} segmen${est} siap (${data.model || '9router'})! Silakan edit atau langsung render.`
              : `⚡ Disusun template lokal (${podcastScenes.length} segmen${est}).`;
          }
          return true;
        }
        if (badge) {
          badge.style.color = '#F87171';
          badge.innerText = `❌ Gagal menyusun naskah: ${data.error || data.detail || 'Respons AI tidak valid'}`;
        }
        return false;
      } catch (err) {
        if (badge) {
          badge.style.color = '#F87171';
          badge.innerText = `❌ Gagal menghubungi server storyboard: ${err.message}`;
        }
        return false;
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.innerText = '✨ BUAT NASKAH BERITA';
        }
      }
    }

    function onPodAspectRatioChange() {
      const ar = document.getElementById('podAspectRatio')?.value || '9:16';
      const fpsEl = document.getElementById('podFps');
      if (fpsEl) fpsEl.value = (ar === '16:9') ? '30' : '60';
    }

    async function submitAsyncPodcastRender(payload, btn, defaultBtnText) {
      const badge = document.getElementById('statusIndicator');
      const msg = document.getElementById('statusMsg');
      const pWrap = document.getElementById('renderProgressWrap');
      const pBar = document.getElementById('renderProgressBar');
      const pPct = document.getElementById('renderProgressPct');
      const res = await fetch('/api/anime/render_story_async', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const initData = await res.json();
      if (!res.ok || !initData.job_id) {
        handleRenderResponse(initData, btn);
        return;
      }
      const jobId = initData.job_id;
      while (true) {
        await new Promise((r) => setTimeout(r, 1100));
        const jr = await fetch(`/api/jobs/${encodeURIComponent(jobId)}`);
        if (!jr.ok) continue;
        const job = await jr.json();
        const pct = Math.max(0, Math.min(100, parseInt(job.progress || 0, 10) || 0));
        if (pWrap && pBar && pPct) {
          pWrap.style.display = 'block';
          pBar.style.width = `${pct}%`;
          pPct.innerText = `${pct}%`;
        }
        if (badge) badge.innerText = `MERENDER • ${pct}%`;
        if (msg && job.stage_text) msg.innerText = job.stage_text;
        if (job.status === 'done') {
          handleRenderResponse(job.result || { status: 'error', error: 'Hasil render kosong' }, btn);
          btn.innerText = defaultBtnText;
          return;
        }
        if (job.status === 'error' || job.status === 'canceled') {
          if (pWrap) pWrap.style.display = 'none';
          handleRenderResponse({ status: 'error', error: job.error || 'Render dibatalkan' }, btn);
          btn.disabled = false;
          btn.innerText = defaultBtnText;
          return;
        }
      }
    }

    async function autoGenerateAndRenderPodcast() {
      const btn = document.getElementById('btnAutoPodRender');
      setLoading(btn, '🤖 AI MENYUSUN BERITA & MERENDER PODCAST...');
      try {
        const ok = await generatePodcastNewsScript();
        if (!ok) {
          btn.disabled = false;
          btn.innerText = '⚡ AI BUAT BERITA & LANGSUNG RENDER';
          return;
        }
        btn.innerText = `🎬 MERENDER ${podcastScenes.length} SEGMEN BERITA...`;
        const title = (document.getElementById('podTitle').value || '').trim() || 'PODKABAR';
        const aspect_ratio = document.getElementById('podAspectRatio')?.value || '9:16';
        const studio_theme = document.getElementById('podStudioTheme')?.value || 'futuristic';
        const clean_mode = Boolean(document.getElementById('podCleanMode')?.checked);
        const channel_name = (document.getElementById('podChannelName')?.value || 'PODKABAR').trim();
        const watermark_text = (document.getElementById('podWatermark')?.value || '').trim();
        const fps = parseInt(document.getElementById('podFps')?.value || '60', 10) || 60;
        const engine_version = document.getElementById('podEngineVersion')?.value || 'v1';
        const bgm_mood = document.getElementById('podBgmMood')?.value || 'tension';
        const chosenSceneStyle = document.getElementById('podSceneStyle')?.value || 'podcast_studio';
        const soloRot = ['office', 'room', 'cafe', 'podcast_studio'];
        const pairCfg = getPodCastPairConfig();
        const scenesPayload = podcastScenes.map((s, i) => ({
          ...s,
          character: pairCfg.isSolo ? (s.character || pairCfg.soloChar) : s.character,
          coStar: pairCfg.isSolo ? 'none' : s.coStar,
          sceneStyle: chosenSceneStyle === 'auto' ? soloRot[i % soloRot.length] : (chosenSceneStyle || s.sceneStyle || 'podcast_studio'),
        }));
        await submitAsyncPodcastRender(
          { title, scenes: scenesPayload, aspect_ratio, studio_theme, clean_mode, channel_name, watermark_text, fps, engine_version, bgm_mood, sources: (document.getElementById('podSources')?.value || '').split(',').map(s => s.trim()).filter(Boolean) },
          btn,
          '⚡ AI BUAT BERITA & LANGSUNG RENDER'
        );
      } catch (err) {
        alert('Error: ' + err.message);
        btn.disabled = false;
        btn.innerText = '⚡ AI BUAT BERITA & LANGSUNG RENDER';
      }
    }

    async function handleRenderPodcastNews() {
      const title = (document.getElementById('podTitle').value || '').trim() || 'PODKABAR';
      const aspect_ratio = document.getElementById('podAspectRatio')?.value || '9:16';
      const studio_theme = document.getElementById('podStudioTheme')?.value || 'futuristic';
      const clean_mode = Boolean(document.getElementById('podCleanMode')?.checked);
      const channel_name = (document.getElementById('podChannelName')?.value || 'PODKABAR').trim();
      const watermark_text = (document.getElementById('podWatermark')?.value || '').trim();
      const fps = parseInt(document.getElementById('podFps')?.value || '60', 10) || 60;
      const engine_version = document.getElementById('podEngineVersion')?.value || 'v1';
      const bgm_mood = document.getElementById('podBgmMood')?.value || 'tension';
      const chosenSceneStyle = document.getElementById('podSceneStyle')?.value || 'podcast_studio';
      const soloRot = ['office', 'room', 'cafe', 'podcast_studio'];
      const pairCfg = getPodCastPairConfig();
      const scenesPayload = podcastScenes.map((s, i) => ({
        ...s,
        character: pairCfg.isSolo ? (s.character || pairCfg.soloChar) : s.character,
        coStar: pairCfg.isSolo ? 'none' : s.coStar,
        sceneStyle: chosenSceneStyle === 'auto' ? soloRot[i % soloRot.length] : (chosenSceneStyle || s.sceneStyle || 'podcast_studio'),
      }));
      const btn = document.getElementById('btnRenderPod');
      setLoading(btn, `⏳ MERENDER PODCAST BERITA (${scenesPayload.length} SEGMEN)...`);
      try {
        await submitAsyncPodcastRender(
          { title, scenes: scenesPayload, aspect_ratio, studio_theme, clean_mode, channel_name, watermark_text, fps, engine_version, bgm_mood, sources: (document.getElementById('podSources')?.value || '').split(',').map(s => s.trim()).filter(Boolean) },
          btn,
          '🎬 RENDER PODCAST BERITA SEKARANG'
        );
      } catch (err) {
        alert('Error: ' + err.message);
        btn.disabled = false;
        btn.innerText = '🎬 RENDER PODCAST BERITA SEKARANG';
      }
    }
    function copyPodcastAiPrompt() {
      const pair = document.getElementById('podCastPair')?.value || 'raka_dimas';
      const isSolo = pair.startsWith('solo_');
      const soloHost = pair.replace('solo_', '');
      const soloName = soloHost.charAt(0).toUpperCase() + soloHost.slice(1);
      const coHost = pair.includes('dimas') ? 'Dimas' : pair.includes('sari') ? 'Sari' : pair.includes('kael') ? 'Kael' : 'Dito';
      const ar = document.getElementById('podAspectRatio')?.value || '9:16';
      const nl = String.fromCharCode(10);
      const scriptLines = podcastScenes.map((s, i) => `Scene ${i + 1} (${(s.character || 'raka').toUpperCase()}): "${(s.dialog || '').trim()}"`).join(nl);
      const prompt = `Create a realistic cinematic Indonesian podcast video ${isSolo ? `featuring one consistent solo Indonesian storyteller host, ${soloName}, speaking directly to the camera` : `featuring two consistent male hosts, Raka and ${coHost}, sitting across a podcast table`} in a modern futuristic studio. Both wear headphones and speak into professional condenser microphones. Natural Indonesian lip-sync, realistic facial expressions, spontaneous conversational gestures, humorous chemistry, warm cinematic lighting with blue and purple LED accents. Maintain identical character appearances, clothing, studio layout, microphones, and camera continuity across all scenes. Vertical ${ar}, realistic 4K appearance, natural movements, clean audio, no distorted hands, no character morphing, no random text or logos.${nl}${nl}SCRIPT:${nl}${scriptLines}`;
      navigator.clipboard?.writeText(prompt).then(() => {
        alert('✅ Prompt Video AI 4K + Naskah Indonesia berhasil disalin ke clipboard!');
      }).catch(() => {
        window.prompt('Salin prompt Video AI berikut:', prompt);
      });
    }

    renderPodcastScenes();

    async function handleAnimeMakerSubmit(e) {
      e.preventDefault();
      const title = (document.getElementById('animeMakerTitle').value || '').trim() || 'ANIMASI 2D CUSTOM';
      const refVoice = document.getElementById('animeMakerChar').value || 'tekotok';
      const sceneStyle = document.getElementById('animeMakerScene').value || 'room';
      const text = document.getElementById('animeMakerText').value;
      if (!text.trim()) return alert('Masukkan dialog karakter terlebih dahulu!');

      const btn = document.getElementById('btnAnimeMakerSubmit');
      setLoading(btn, "🎙️ CLONING SUARA & MERENDER ANIMASI 2D...");
      try {
        const res = await fetch('/api/anime/generate_video', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ref_voice: refVoice,
            text: text,
            title: title,
            scene_style: sceneStyle,
            language: 'indonesian',
            speed: 1.0,
            num_step: 24
          })
        });
        const data = await res.json();
        handleRenderResponse(data, btn);
      } catch (err) {
        alert('Error: ' + err.message);
        btn.disabled = false;
        btn.innerText = "🎬 BUAT VIDEO ANIMASI 2D SEKARANG";
      }
    }

    async function generateExplainerScript() {
      const topic = (document.getElementById('expIdea').value || '').trim();
      if (!topic) return alert('Masukkan topik / ide explainer terlebih dahulu!');
      const style = document.getElementById('expStyle').value || 'tech_tiktok';
      const durationSec = parseInt(document.getElementById('expDuration').value || '30', 10);
      const btn = document.getElementById('btnExpAiGen');
      const badge = document.getElementById('expAiBadge');
      btn.disabled = true;
      btn.innerText = '⏳ MENYUSUN...';
      if (badge) {
        badge.style.display = 'block';
        badge.style.color = '#38BDF8';
        badge.innerText = '🤖 AI 9router sedang menyusun judul & naskah narasi otomatis...';
      }
      try {
        const res = await fetch('/api/explainer/generate_script', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ topic, style, duration_sec: durationSec })
        });
        const data = await res.json();
        if (data.status === 'success') {
          document.getElementById('expTitle').value = data.title || topic.toUpperCase();
          document.getElementById('expText').value = data.script || '';
          if (badge) {
            badge.style.color = data.ai_powered ? '#4ADE80' : '#FBBF24';
            badge.innerText = data.ai_powered
              ? `✅ Judul & naskah narasi disusun otomatis oleh AI (${data.model || '9router'})!`
              : '⚡ Disusun oleh template lokal (AI 9router sedang tidak aktif).';
          }
        }
      } catch (err) {
        alert('Gagal generate naskah: ' + err.message);
      } finally {
        btn.disabled = false;
        btn.innerText = '✨ GENERATE NASKAH';
      }
    }

    async function handleMotionExplainerTab(e) {
      e.preventDefault();
      const title = (document.getElementById('expTitle').value || '').trim() || 'MOTION EXPLAINER PRO';
      const refVoice = document.getElementById('expVoice').value || 'tech_narrator';
      const bgmMode = document.getElementById('expBgm')?.value || 'lofi';
      const accentTheme = document.getElementById('expTheme')?.value || 'auto';
      const speedVal = parseFloat(document.getElementById('expSpeed')?.value || '1.0') || 1.0;
      const text = document.getElementById('expText').value;
      if (!text.trim()) return alert('Masukkan naskah video terlebih dahulu!');
      const btn = document.getElementById('btnExpSubmit');
      setLoading(btn, "✨ MENSINTESIS SUARA & MERENDER MOTION EXPLAINER PRO...");
      try {
        const res = await fetch('/api/anime/generate_video', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ref_voice: refVoice,
            text: text,
            title: title,
            scene_style: 'motion_explainer',
            language: 'indonesian',
            speed: speedVal,
            num_step: 24,
            bgm_mode: bgmMode,
            accent_theme: accentTheme
          })
        });
        const data = await res.json();
        handleRenderResponse(data, btn);
      } catch (err) {
        alert('Error: ' + err.message);
        btn.disabled = false;
        btn.innerText = "✨ GENERATE VIDEO MOTION EXPLAINER PRO";
      }
    }

    async function handleCloneAndAnimate() {
      const refVoice = document.getElementById('cloneRefVoice').value;
      const text = document.getElementById('cloneText').value;
      const title = (document.getElementById('cloneVideoTitle').value || '').trim() || 'ANIMASI 2D CUSTOM';
      const sceneStyle = document.getElementById('cloneSceneStyle').value || 'room';
      const language = document.getElementById('cloneLanguage').value;
      const speed = parseFloat(document.getElementById('cloneSpeed').value);
      const numSteps = parseInt(document.getElementById('cloneSteps').value, 10);
      const instruct = (refVoice === 'design') ? document.getElementById('cloneDesignInstruct').value : null;

      if (!text.trim()) return alert('Masukkan kalimat dialog terlebih dahulu!');
      if (refVoice === 'custom') {
        return alert('Untuk video animasi 2D otomatis, pilih Beto Tekotok, Martin Vernalta, Malaikat Maut, atau Voice Design.');
      }

      const btn = document.getElementById('btnCloneVideoSubmit');
      setLoading(btn, "🎙️ CLONING SUARA + MERENDER ANIMASI 2D...");

      try {
        const res = await fetch('/api/anime/generate_video', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ref_voice: refVoice,
            text: text,
            title: title,
            scene_style: sceneStyle,
            language: language,
            speed: speed,
            num_step: numSteps,
            instruct: instruct
          })
        });
        const data = await res.json();
        handleRenderResponse(data, btn);
      } catch (err) {
        alert('Error: ' + err.message);
        btn.disabled = false;
        btn.innerText = "🎬 GENERATE SUARA + VIDEO ANIMASI 2D";
      }
    }

    let logCursor = 0;
    async function pollCmdLogs() {
      try {
        const res = await fetch('/api/logs?since=' + logCursor);
        const box = document.getElementById('cmdLogBox');
        if (res.status === 401) {
          if (box && !box.dataset.lockedShown) {
            box.innerHTML = '<div style="color:#fbbf24;">🔒 Log proses terkunci. Klik tombol <b>🔒 API Key</b> di pojok kanan atas untuk masuk.</div>';
            box.dataset.lockedShown = '1';
          }
          return;
        }
        if (box && box.dataset.lockedShown) {
          box.innerHTML = '';
          delete box.dataset.lockedShown;
        }
        const data = await res.json();
        if (data.lines && data.lines.length > 0) {
          const wasNearBottom = (box.scrollHeight - box.scrollTop - box.clientHeight) < 60;
          data.lines.forEach(item => {
            const div = document.createElement('div');
            let color = '#cbd5e1';
            if (item.text.includes('❌') || item.text.includes('ERROR') || item.text.includes('Traceback')) color = '#f87171';
            else if (item.text.includes('⚠️')) color = '#fbbf24';
            else if (item.text.includes('✅') || item.text.includes('SELESAI')) color = '#4ade80';
            else if (item.text.includes('🚀') || item.text.includes('🎬') || item.text.includes('🎙️') || item.text.includes('⬇️')) color = '#38bdf8';
            div.style.color = color;
            div.textContent = `[${item.time}] ${item.text}`;
            box.appendChild(div);
          });
          while (box.children.length > 400) {
            box.removeChild(box.firstChild);
          }
          if (wasNearBottom || logCursor === 0) {
            box.scrollTop = box.scrollHeight;
          }
        }
        if (typeof data.next_cursor === 'number') {
          logCursor = data.next_cursor;
        }
      } catch (e) {}
    }

    async function clearCmdLogs() {
      await fetch('/api/logs/clear', { method: 'POST' });
      document.getElementById('cmdLogBox').innerHTML = '';
    }


    async function deleteOutputVideo(filename) {
      if (!confirm(`Hapus video "${filename}" permanen?`)) return;
      const pv = document.getElementById('previewPlayer');
      if (pv && ((pv.src || '').includes(encodeURIComponent(filename)) || (pv.src || '').includes(filename))) {
        pv.pause();
        pv.removeAttribute('src');
        pv.load();
        pv.style.display = 'none';
        const ph = document.getElementById('previewPlaceholder');
        if (ph) ph.style.display = '';
      }
      try {
        const res = await fetch(`/api/output/${encodeURIComponent(filename)}`, { method: 'DELETE' });
        const raw = await res.text();
        let data = {};
        try { data = JSON.parse(raw); } catch (_) { data = { error: raw || `HTTP ${res.status}` }; }
        if (res.ok && data.status === 'success') {
          loadOutputGallery();
        } else {
          alert(`Gagal menghapus video: ${data.error || 'Unknown error'}`);
        }
      } catch (e) {
        alert(`Error koneksi: ${e.message}`);
      }
    }

    async function stopActiveRender() {
      try {
        const res = await fetch('/api/render/stop', { method: 'POST' });
        const data = await res.json();
        if (typeof setStatus === 'function') {
          setStatus('error', '⏹️ Render dihentikan oleh pengguna.');
        }
        const btnPod = document.getElementById('btnRenderPod');
        if (btnPod) { btnPod.disabled = false; btnPod.innerText = '🎬 RENDER PODCAST BERITA SEKARANG'; }
        const btnAutoPod = document.getElementById('btnAutoPodRender');
        if (btnAutoPod) { btnAutoPod.disabled = false; }
        const btnStory = document.getElementById('btnRenderStory');
        if (btnStory) { btnStory.disabled = false; }
      } catch (e) {
        alert(`Gagal menghentikan render: ${e.message}`);
      }
    }

    async function loadOutputGallery() {
      try {
        const res = await fetch('/api/outputs');
        const list = document.getElementById('outputGalleryList');
        if (!list) return;
        if (res.status === 401) {
          list.innerHTML = '<div style="font-size: 12px; color: #fbbf24;">🔒 Output terkunci — masukkan API Key untuk melihat daftar video.</div>';
          return;
        }
        const data = await res.json();
        if (!data.outputs || data.outputs.length === 0) {
          list.innerHTML = '<div style="font-size: 12px; color: var(--text-dim);">Belum ada video output.</div>';
          return;
        }
        list.innerHTML = '';
        data.outputs.forEach(item => {
          const row = document.createElement('div');
          row.style.cssText = 'display: flex; align-items: center; justify-content: space-between; gap: 8px; background: rgba(0,0,0,0.4); border: 1px solid rgba(255,255,255,0.08); border-radius: 10px; padding: 8px 10px;';
          row.innerHTML = `
            <div style="min-width: 0; flex: 1;">
              <div style="font-size: 12px; font-weight: 700; color: #f1f5f9; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${item.name}">${item.name}</div>
              <div style="font-size: 10.5px; color: var(--text-dim);">${item.size_mb} MB • ${item.mtime}</div>
            </div>
            <div style="display: flex; gap: 6px;">
              <button type="button" onclick="loadPreviewVideo('${item.name.replace(/'/g, "\\'")}')" style="background: rgba(0,223,216,0.18); border: 1px solid #00DFD8; color: #00DFD8; padding: 4px 8px; border-radius: 6px; font-size: 11px; font-weight: 700; cursor: pointer;">▶️</button>
              <a href="/api/output/${encodeURIComponent(item.name)}" download style="background: rgba(0,255,102,0.18); border: 1px solid #00FF66; color: #00FF66; padding: 4px 8px; border-radius: 6px; font-size: 11px; font-weight: 700; text-decoration: none;">⬇️</a>
              <button type="button" onclick="deleteOutputVideo('${item.name.replace(/'/g, "\\'")}')" title="Hapus video" style="background: rgba(239,68,68,0.18); border: 1px solid #EF4444; color: #FCA5A5; padding: 4px 8px; border-radius: 6px; font-size: 11px; font-weight: 700; cursor: pointer;">🗑️</button>
            </div>
          `;
          list.appendChild(row);
        });
      } catch (e) {}
    }

    renderStoryScenes();
    loadStoryProjectsList();
    loadLocalVideos();
    loadOutputGallery();
    refreshAuthStatus();
    pollCmdLogs();
    setInterval(pollCmdLogs, 1000);


async function autoEnrichPodcastChartsAndNews() {
  if (!Array.isArray(podcastScenes) || podcastScenes.length === 0) {
    alert("Belum ada segmen naskah untuk dipindai.");
    return;
  }
  const btn = document.getElementById("btnAutoChartNews");
  const oldText = btn ? btn.textContent : "";
  if (btn) {
    btn.disabled = true;
    btn.textContent = "⏳ Memindai Angka & Fakta...";
  }
  try {
    const titleEl = document.getElementById("podTitle") || document.getElementById("podIdea");
    const sources = (document.getElementById("podSources")?.value || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const res = await fetch("/api/anime/auto_visuals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: titleEl ? titleEl.value : "",
        scenes: podcastScenes,
        sources,
      }),
    });
    const data = await res.json();
    if (data.status === "success" && Array.isArray(data.scenes)) {
      podcastScenes = data.scenes;
      renderPodcastScenes();
      alert(`Selesai! Terpasang otomatis: ${data.news_count} Kartu Berita & ${data.chart_count} Grafik Data dari naskahmu (tanpa AI).`);
    } else {
      alert("Gagal memindai visual otomatis: " + (data.message || "Unknown error"));
    }
  } catch (err) {
    alert("Error koneksi Auto Visuals: " + err);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = oldText;
    }
  }
}

window.autoEnrichPodcastChartsAndNews = autoEnrichPodcastChartsAndNews;

async function smartEnrichPodcastMotion() {
  if (!Array.isArray(podcastScenes) || podcastScenes.length === 0) {
    alert("Belum ada segmen untuk dianalisis AI.");
    return;
  }
  const btn = document.getElementById("btnSmartAiMotion");
  const oldText = btn ? btn.textContent : "";
  if (btn) {
    btn.disabled = true;
    btn.textContent = "⏳ AI Menganalisis Scene...";
  }
  try {
    const titleEl = document.getElementById("podTitle") || document.getElementById("podIdea");
    const modelEl = document.getElementById("podAiModel");
    const res = await fetch("/api/anime/smart_motion", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: titleEl ? titleEl.value : "",
        scenes: podcastScenes,
        ai_model: modelEl ? modelEl.value : "",
        force: true
      })
    });
    const data = await res.json();
    if (data.status === "success" && Array.isArray(data.scenes)) {
      podcastScenes = data.scenes;
      renderPodcastScenes();
      alert(`Selesai! AI memilih ${data.picked} scene penting dan membuatkan custom SVG motion grafik.`);
    } else {
      alert("Gagal enrich AI Motion: " + (data.message || "Unknown error"));
    }
  } catch (err) {
    alert("Error koneksi AI Motion: " + err);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = oldText;
    }
  }
}

window.smartEnrichPodcastMotion = smartEnrichPodcastMotion;


    // --- PODKABAR SUITE: PREVIEW THUMB, RADAR BERITA & BATCH TELEGRAM ---
    let _podRadarPicks = [];
    let _podBatchPollTimer = null;

    async function fetchPodcastTrendingRadar() {
      const cat = document.getElementById('podNewsCategory')?.value || 'all';
      const ai_model = document.getElementById('podAiModel')?.value || 'openai/gpt-oss-120b';
      const btn = document.getElementById('btnPodRadar');
      const box = document.getElementById('podNewsRadarBox');
      if (btn) { btn.disabled = true; btn.innerText = 'Memindai berita...'; }
      if (box) { box.style.display = 'block'; box.innerHTML = '<div style="font-size:12.5px;font-weight:700;color:#38BDF8;padding:8px 4px;">Sedang memindai Google News Indonesia &amp; menyusun 3 isu viral... (mohon tunggu ~5-15 detik)</div>'; }
      try {
        const res = await fetch('/api/podcast/trending_news', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ category: cat, ai_model })
        });
        const data = await res.json();
        if (res.ok && data.status === 'success' && Array.isArray(data.picks)) {
          _podRadarPicks = data.picks;
          box.style.display = 'grid';
          box.innerHTML = data.picks.map((pk, idx) => `
            <div style="background: rgba(30,41,59,0.9); border: 1px solid rgba(56,189,248,0.35); border-radius: 10px; padding: 10px; display: flex; flex-direction: column; justify-content: space-between; gap: 6px;">
              <div>
                <div style="font-size: 10px; font-weight: 800; color: #38BDF8; text-transform: uppercase;">${escapeHtml(pk.source || 'Media')}</div>
                <div style="font-size: 12.5px; font-weight: 800; color: #F8FAFC; margin-top: 2px;">${escapeHtml(pk.headline || '')}</div>
                <div style="font-size: 11px; color: #CBD5E1; margin-top: 4px;">Hook: ${escapeHtml(pk.hook_angle || '')}</div>
              </div>
              <button type="button" onclick="usePodcastRadarPick(${idx})" style="background: linear-gradient(135deg, #F59E0B, #EF4444); border: none; color: #fff; padding: 6px 10px; border-radius: 6px; font-size: 11px; font-weight: 800; cursor: pointer;">
                Pakai &amp; Buat Naskah
              </button>
            </div>
          `).join('');
        } else {
          box.innerHTML = `<div style="font-size:12px;color:#F87171;">Gagal mengambil radar: ${escapeHtml(data.error || 'Unknown error')}</div>`;
        }
      } catch (err) {
        if (box) box.innerHTML = `<div style="font-size:12px;color:#F87171;">Error: ${escapeHtml(err.message)}</div>`;
      } finally {
        if (btn) { btn.disabled = false; btn.innerText = 'Cari 3 Isu Viral Hari Ini'; }
      }
    }

    function escapeHtml(s) {
      return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }

    async function usePodcastRadarPick(idx) {
      const pk = _podRadarPicks[idx];
      if (!pk) return;
      const ideaEl = document.getElementById('podIdea');
      const titleEl = document.getElementById('podTitle');
      const srcEl = document.getElementById('podSources');
      if (ideaEl) ideaEl.value = pk.idea_prompt || pk.headline || '';
      if (titleEl && pk.suggested_title) titleEl.value = pk.suggested_title;
      if (srcEl && pk.source) srcEl.value = pk.source;
      await generatePodcastNewsScript();
    }

    async function previewPodcastThumb() {
      const btn = document.getElementById('btnPodPreviewThumb');
      const box = document.getElementById('podThumbPreviewBox');
      const img = document.getElementById('podThumbPreviewImg');
      const title = (document.getElementById('podTitle')?.value || '').trim() || 'PODKABAR';
      const aspect_ratio = document.getElementById('podAspectRatio')?.value || '9:16';
      const studio_theme = document.getElementById('podStudioTheme')?.value || 'futuristic';
      const clean_mode = Boolean(document.getElementById('podCleanMode')?.checked);
      const channel_name = (document.getElementById('podChannelName')?.value || 'PODKABAR').trim();
      const watermark_text = (document.getElementById('podWatermark')?.value || '').trim();
      const fps = parseInt(document.getElementById('podFps')?.value || '60', 10) || 60;
      const engine_version = document.getElementById('podEngineVersion')?.value || 'v1';
      const pairCfg = getPodCastPairConfig();
      const chosenSceneStyle = document.getElementById('podSceneStyle')?.value || 'podcast_studio';
      const scenesPayload = (podcastScenes || []).slice(0, 2).map((s) => ({
        ...s,
        character: pairCfg.isSolo ? (s.character || pairCfg.soloChar) : s.character,
        coStar: pairCfg.isSolo ? 'none' : s.coStar,
        sceneStyle: chosenSceneStyle === 'auto' ? 'podcast_studio' : (chosenSceneStyle || s.sceneStyle || 'podcast_studio'),
      }));
      if (!scenesPayload.length) { alert('Minimal harus ada 1 segmen untuk cek thumbnail.'); return; }
      if (btn) { btn.disabled = true; btn.innerText = 'Merender preview (~5 detik)...'; }
      try {
        const res = await fetch('/api/podcast/preview_thumb', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title, scenes: scenesPayload, aspect_ratio: aspect_ratio === 'both' ? '9:16' : aspect_ratio,
            studio_theme, clean_mode, channel_name, watermark_text, fps, engine_version,
            sources: (document.getElementById('podSources')?.value || '').split(',').map(s => s.trim()).filter(Boolean)
          })
        });
        const data = await res.json();
        if (res.ok && data.status === 'success' && data.thumb_url) {
          if (img) img.src = data.thumb_url + '?t=' + Date.now();
          if (box) box.style.display = 'block';
        } else {
          alert('Gagal render preview thumbnail: ' + (data.error || 'Unknown error'));
        }
      } catch (err) {
        alert('Error preview thumbnail: ' + err.message);
      } finally {
        if (btn) { btn.disabled = false; btn.innerText = 'Cek Thumbnail (~5 Detik)'; }
      }
    }

    async function loadPodcastBatchJsonList() {
      const box = document.getElementById('podBatchJsonList');
      if (!box) return;
      try {
        const res = await fetch('/api/podcast/saved_jsons');
        const data = await res.json();
        const items = data.items || [];
        if (!items.length) {
          box.innerHTML = '<div style="font-size:12px;color:#94A3B8;">Belum ada file JSON episode di folder PODCAST.</div>';
          return;
        }
        box.innerHTML = items.map(it => `
          <label style="display:flex; align-items:center; gap:8px; background:rgba(30,41,59,0.75); padding:7px 10px; border-radius:8px; border:1px solid rgba(255,255,255,0.1); font-size:11.5px; cursor:pointer; margin:0;">
            <input type="checkbox" class="pod-batch-cb" value="${escapeHtml(it.filename)}" style="width:14px; height:14px; flex-shrink:0;">
            <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${escapeHtml(it.filename)}">
              <b>${escapeHtml(it.title)}</b> <span style="color:#94A3B8;">(${it.scenesCount} segmen)</span>
            </span>
          </label>
        `).join('');
      } catch (err) {
        box.innerHTML = `<div style="font-size:12px;color:#F87171;">Gagal memuat daftar JSON: ${escapeHtml(err.message)}</div>`;
      }
    }

    async function startPodcastBatchRender() {
      const checked = Array.from(document.querySelectorAll('.pod-batch-cb:checked')).map(el => el.value);
      if (!checked.length) { alert('Centang minimal 1 file JSON di daftar antrean!'); return; }
      const send_telegram = Boolean(document.getElementById('podBatchSendTelegram')?.checked);
      const btn = document.getElementById('btnPodBatchStart');
      if (btn) { btn.disabled = true; btn.innerText = 'Memulai antrean...'; }
      try {
        const res = await fetch('/api/podcast/batch_render', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ filenames: checked, send_telegram })
        });
        const data = await res.json();
        if (!res.ok) {
          alert(data.error || 'Gagal memulai batch render');
          if (btn) { btn.disabled = false; btn.innerText = 'Render Antrean Terpilih'; }
          return;
        }
        pollPodcastBatchStatus();
        if (_podBatchPollTimer) clearInterval(_podBatchPollTimer);
        _podBatchPollTimer = setInterval(pollPodcastBatchStatus, 3000);
      } catch (err) {
        alert('Error batch render: ' + err.message);
        if (btn) { btn.disabled = false; btn.innerText = 'Render Antrean Terpilih'; }
      }
    }

    async function pollPodcastBatchStatus() {
      const box = document.getElementById('podBatchStatusBox');
      const btn = document.getElementById('btnPodBatchStart');
      if (!box) return;
      try {
        const res = await fetch('/api/podcast/batch_status');
        const st = await res.json();
        box.style.display = 'block';
        const doneCount = (st.completed || []).length;
        const errCount = (st.errors || []).length;
        const statusLabel = st.running
          ? `Sedang memproses [${st.current_index}/${st.total}]: <b>${escapeHtml(st.current_title || st.current_file)}</b>`
          : `Antrean selesai. Berhasil: <b>${doneCount}</b>, Gagal: <b>${errCount}</b>`;
        const doneList = (st.completed || []).map(c =>
          `<div style="color:#4ADE80;">OK: ${escapeHtml(c.output)} ${c.telegram && c.telegram.video_sent ? '(Terkirim ke Telegram)' : ''}</div>`
        ).join('');
        const errList = (st.errors || []).map(e =>
          `<div style="color:#F87171;">Gagal (${escapeHtml(e.file)}): ${escapeHtml(e.error)}</div>`
        ).join('');
        box.innerHTML = `<div>${statusLabel}</div>${doneList}${errList}`;
        if (!st.running) {
          if (_podBatchPollTimer) { clearInterval(_podBatchPollTimer); _podBatchPollTimer = null; }
          if (btn) { btn.disabled = false; btn.innerText = 'Render Antrean Terpilih'; }
          if (typeof loadOutputs === 'function') loadOutputs();
        }
      } catch (e) {}
    }

    loadPodcastBatchJsonList();


// =========================================================
// STATUS KATA-KATA (QUOTES PNG & MP4)
// =========================================================
async function generateQuoteAI() {
  const btn = document.getElementById('btnQuoteAiGen');
  const topic = document.getElementById('quoteAiTopic')?.value || '';
  const mood = document.getElementById('quoteAiMood')?.value || 'malam';
  if (btn) { btn.disabled = true; btn.textContent = '⏳ Generating...'; }
  try {
    const res = await fetch('/api/quotes/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic, mood })
    });
    const data = await res.json();
    if (data.status === 'success') {
      if (data.quote) document.getElementById('quoteText').value = data.quote;
      if (data.tag !== undefined) document.getElementById('quoteTag').value = data.tag;
      if (data.author !== undefined) document.getElementById('quoteAuthor').value = data.author;
    } else {
      alert('Gagal generate AI: ' + (data.error || 'Unknown error'));
    }
  } catch (err) {
    alert('Error: ' + err.message);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '✨ Generate AI'; }
  }
}

async function renderQuoteStatus(fmt) {
  const quote = (document.getElementById('quoteText')?.value || '').trim();
  if (!quote) {
    alert('Teks kata-kata tidak boleh kosong!');
    return;
  }
  const tag = document.getElementById('quoteTag')?.value || '';
  const author = document.getElementById('quoteAuthor')?.value || '';
  const watermark = document.getElementById('quoteWatermark')?.value || '';
  const theme = document.getElementById('quoteTheme')?.value || 'obsidian_gold';
  const bgm = document.getElementById('quoteBgm')?.value || 'bgm/chill.mp3';
  const duration_sec = parseInt(document.getElementById('quoteDuration')?.value || '12', 10);

  const ind = document.getElementById('statusIndicator');
  const msg = document.getElementById('statusMsg');
  if (ind) { ind.textContent = 'Merender Status...'; ind.className = 'status-badge processing'; }
  if (msg) msg.textContent = fmt === 'png' ? 'Membuat poster PNG 9:16...' : 'Merender video 9:16 + musik BGM (tunggu sebentar)...';

  try {
    const res = await fetch('/api/quotes/render', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ quote, author, tag, theme, bgm, duration_sec, fmt, watermark })
    });
    const data = await res.json();
    if (data.status !== 'success') {
      throw new Error(data.error || 'Render gagal');
    }

    if (ind) { ind.textContent = 'Selesai!'; ind.className = 'status-badge ready'; }
    if (msg) msg.textContent = 'Status Kata-Kata berhasil dibuat.';

    const dlBox = document.getElementById('downloadBtnContainer');
    const dlBtn = document.getElementById('downloadBtn');
    const player = document.getElementById('previewPlayer');
    const placeholder = document.getElementById('previewPlaceholder');
    const thumbBox = document.getElementById('thumbPreviewBox');
    const thumbImg = document.getElementById('thumbPreviewImg');
    const dlThumb = document.getElementById('downloadThumbBtn');

    if (dlBox) dlBox.style.display = 'block';

    if (data.mp4_url) {
      if (placeholder) placeholder.style.display = 'none';
      if (player) {
        player.style.display = 'block';
        player.src = data.mp4_url + '?t=' + Date.now();
        player.load();
      }
      if (dlBtn) {
        dlBtn.style.display = 'block';
        dlBtn.href = data.mp4_url;
        dlBtn.setAttribute('download', data.mp4_filename || 'status.mp4');
      }
    } else if (dlBtn) {
      dlBtn.style.display = 'none';
    }

    if (data.png_url) {
      if (thumbBox) thumbBox.style.display = 'block';
      if (thumbImg) thumbImg.src = data.png_url + '?t=' + Date.now();
      if (dlThumb) {
        dlThumb.href = data.png_url;
        dlThumb.setAttribute('download', data.png_filename || 'status.png');
      }
      if (!data.mp4_url && player && placeholder) {
        player.style.display = 'none';
        placeholder.style.display = 'none';
      }
    }

    if (typeof loadOutputs === 'function') loadOutputs();
  } catch (err) {
    if (ind) { ind.textContent = 'Error'; ind.className = 'status-badge error'; }
    if (msg) msg.textContent = err.message;
    alert('Gagal render Status Kata-Kata: ' + err.message);
  }
}
