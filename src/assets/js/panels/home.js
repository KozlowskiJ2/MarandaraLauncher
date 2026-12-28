/**
 * @author Luuxis
 * Luuxis License v1.0 (voir fichier LICENSE pour les détails en FR/EN)
 */
import { config, database, logger, changePanel, appdata, setStatus, pkg, popup } from '../utils.js'
import { refreshMicrosoftAccount } from '../utils/session.js'

const { Launch } = require('minecraft-java-core')
const { shell, ipcRenderer } = require('electron')
const path = require('path')
const { ensureDedicatedGpuPreference, applyGpuLaunchEnvironment } = require('./assets/js/gpuPreference.js')

class Home {
    static id = "home";
    async init(config) {
        this.config = config;
        this.db = new database();
        this.news()
        this.socialLick()
        this.instancesSelect()
        this.bindChrome()
        this.mojangStatus()
        document.querySelector('.settings-btn').addEventListener('click', e => changePanel('settings'))
    }

    bindChrome() {
        let newsToggle = document.querySelector('.news-toggle')
        let newsOverlay = document.querySelector('.news-overlay')
        newsOverlay?.classList.remove('open')
        newsToggle?.classList.remove('open')
        newsToggle?.addEventListener('click', () => {
            newsOverlay?.classList.toggle('open')
            newsToggle.classList.toggle('open')
        })
        newsOverlay?.addEventListener('click', e => {
            if (e.target === newsOverlay) {
                newsOverlay.classList.remove('open')
                newsToggle?.classList.remove('open')
            }
        })
        document.querySelector('.player-head')?.addEventListener('click', () => changePanel('settings'))
    }

    async mojangStatus() {
        let dot = document.querySelector('.mojang-status-dot')
        if (!dot) return
        try {
            let res = await fetch('https://sessionserver.mojang.com/session/minecraft/hasJoined?username=Mojang&serverId=0')
            if (res.ok || res.status === 204 || res.status === 403 || res.status === 400) {
                dot.classList.remove('unknown', 'red')
            } else {
                dot.classList.add('red')
            }
        } catch (err) {
            dot.classList.add('unknown')
        }
    }

    async news() {
        let newsElement = document.querySelector('.news-list');
        let news = await config.getNews(this.config).then(res => res).catch(err => false);
        if (news) {
            if (!news.length) {
                let blockNews = document.createElement('div');
                const date = this.getdate(new Date())
                blockNews.classList.add('news-block');
                blockNews.innerHTML = `
                    <div class="news-header">
                        <img class="server-status-icon" src="assets/images/icon/icon.png">
                        <div class="header-text">
                            <div class="title">Nenhuma notícia disponível no momento.</div>
                        </div>
                        <div class="date">
                            <div class="day">${date.day}</div>
                            <div class="month">${date.month}</div>
                        </div>
                    </div>
                    <div class="news-content">
                        <div class="bbWrapper">
                            <p>Aqui você acompanha as notícias de Marandara.</p>
                        </div>
                    </div>`
                newsElement.appendChild(blockNews);
            } else {
                for (let News of news) {
                    let date = this.getdate(News.publish_date)
                    let blockNews = document.createElement('div');
                    blockNews.classList.add('news-block');
                    blockNews.innerHTML = `
                        <div class="news-header">
                            <img class="server-status-icon" src="assets/images/icon/icon.png">
                            <div class="header-text">
                                <div class="title">${News.title}</div>
                            </div>
                            <div class="date">
                                <div class="day">${date.day}</div>
                                <div class="month">${date.month}</div>
                            </div>
                        </div>
                        <div class="news-content">
                            <div class="bbWrapper">
                                <p>${News.content.replace(/\n/g, '</br>')}</p>
                                <p class="news-author">Autor - <span>${News.author}</span></p>
                            </div>
                        </div>`
                    newsElement.appendChild(blockNews);
                }
            }
        } else {
            let blockNews = document.createElement('div');
            const date = this.getdate(new Date())
            blockNews.classList.add('news-block');
            blockNews.innerHTML = `
                <div class="news-header">
                        <img class="server-status-icon" src="assets/images/icon/icon.png">
                        <div class="header-text">
                            <div class="title">Erro.</div>
                        </div>
                        <div class="date">
                            <div class="day">${date.day}</div>
                            <div class="month">${date.month}</div>
                        </div>
                    </div>
                    <div class="news-content">
                        <div class="bbWrapper">
                            <p>Não foi possível carregar as notícias.<br>Verifique a configuração do launcher.</p>
                        </div>
                    </div>`
            newsElement.appendChild(blockNews);
        }
    }

    socialLick() {
        document.querySelectorAll('.social-block').forEach(e => {
            e.addEventListener('click', () => {
                const url = e.dataset.url;
                if (!url || e.classList.contains('social-disabled')) return;
                try {
                    if ('https:' !== new URL(url).protocol) return;
                    shell.openExternal(url)
                } catch (err) {
                    return;
                }
            })
        })
    }

    async instancesSelect() {
        let configClient = await this.db.readData('configClient')
        let auth = await this.db.readData('accounts', configClient.account_selected)
        let instancesList = await config.getInstanceList()
        let instanceSelect = instancesList.find(i => i.name == configClient?.instance_select) ? configClient?.instance_select : null

        let instanceBTN = document.querySelector('.play-instance')
        let instancePopup = document.querySelector('.instance-popup')
        let instancesListPopup = document.querySelector('.instances-List')
        let instanceCloseBTN = document.querySelector('.close-popup')

        if (instancesList.length === 1) {
            document.querySelector('.instance-select').style.display = 'none'
        }
        let instanceName = document.querySelector('.instance-name')
        if (instanceName && instanceSelect) instanceName.textContent = String(instanceSelect).toUpperCase()

        if (!instanceSelect) {
            let newInstanceSelect = instancesList.find(i => i.whitelistActive == false)
            let configClient = await this.db.readData('configClient')
            configClient.instance_select = newInstanceSelect.name
            instanceSelect = newInstanceSelect.name
            await this.db.updateData('configClient', configClient)
        }

        for (let instance of instancesList) {
            if (instance.whitelistActive) {
                let whitelist = instance.whitelist.find(whitelist => whitelist == auth?.name)
                if (whitelist !== auth?.name) {
                    if (instance.name == instanceSelect) {
                        let newInstanceSelect = instancesList.find(i => i.whitelistActive == false)
                        let configClient = await this.db.readData('configClient')
                        configClient.instance_select = newInstanceSelect.name
                        instanceSelect = newInstanceSelect.name
                        setStatus(newInstanceSelect.status)
                        await this.db.updateData('configClient', configClient)
                    }
                }
            } else console.log(`Initializing instance ${instance.name}...`)
            if (instance.name == instanceSelect) setStatus(instance.status)
        }

        instancePopup.addEventListener('click', async e => {
            let configClient = await this.db.readData('configClient')

            if (e.target.classList.contains('instance-elements')) {
                let newInstanceSelect = e.target.id
                let activeInstanceSelect = document.querySelector('.active-instance')

                if (activeInstanceSelect) activeInstanceSelect.classList.toggle('active-instance');
                e.target.classList.add('active-instance');

                configClient.instance_select = newInstanceSelect
                await this.db.updateData('configClient', configClient)
                instanceSelect = instancesList.filter(i => i.name == newInstanceSelect)
                instancePopup.style.display = 'none'
                let instance = await config.getInstanceList()
                let options = instance.find(i => i.name == configClient.instance_select)
                let instanceName = document.querySelector('.instance-name')
                if (instanceName) instanceName.textContent = String(configClient.instance_select).toUpperCase()
                await setStatus(options.status)
            }
        })

        instanceBTN.addEventListener('click', async e => {
            let configClient = await this.db.readData('configClient')
            let instanceSelect = configClient.instance_select
            let auth = await this.db.readData('accounts', configClient.account_selected)

            if (e.target.classList.contains('instance-select')) {
                instancesListPopup.innerHTML = ''
                for (let instance of instancesList) {
                    if (instance.whitelistActive) {
                        instance.whitelist.map(whitelist => {
                            if (whitelist == auth?.name) {
                                if (instance.name == instanceSelect) {
                                    instancesListPopup.innerHTML += `<div id="${instance.name}" class="instance-elements active-instance">${instance.name}</div>`
                                } else {
                                    instancesListPopup.innerHTML += `<div id="${instance.name}" class="instance-elements">${instance.name}</div>`
                                }
                            }
                        })
                    } else {
                        if (instance.name == instanceSelect) {
                            instancesListPopup.innerHTML += `<div id="${instance.name}" class="instance-elements active-instance">${instance.name}</div>`
                        } else {
                            instancesListPopup.innerHTML += `<div id="${instance.name}" class="instance-elements">${instance.name}</div>`
                        }
                    }
                }

                instancePopup.style.display = 'flex'
            }

            if (!e.target.classList.contains('instance-select')) this.startGame()
        })

        instanceCloseBTN.addEventListener('click', () => instancePopup.style.display = 'none')
    }

    async startGame() {
        if (this.launching) return
        this.launching = true

        let playInstanceBTN = document.querySelector('.play-instance')
        let infoStartingBOX = document.querySelector('.info-starting-game')
        let infoStarting = document.querySelector(".info-starting-game-text")
        let progressBar = document.querySelector('.progress-bar')

        playInstanceBTN.style.display = "none"
        infoStartingBOX.style.display = "block"
        infoStarting.innerHTML = `Validando sessão...`

        let configClient
        let instance
        let authenticator
        let options
        try {
            configClient = await this.db.readData('configClient')
            instance = await config.getInstanceList()
            authenticator = await this.db.readData('accounts', configClient.account_selected)
            options = instance.find(i => i.name == configClient.instance_select)
        } catch (err) {
            this.launching = false
            infoStartingBOX.style.display = "none"
            playInstanceBTN.style.display = "flex"
            new popup().openPopup({
                title: 'Erro',
                content: 'Não foi possível preparar o lançamento do jogo.',
                color: 'red',
                options: true
            })
            console.error(err)
            return
        }

        if (!authenticator) {
            this.launching = false
            infoStartingBOX.style.display = "none"
            playInstanceBTN.style.display = "flex"
            new popup().openPopup({
                title: 'Sessão expirada',
                content: 'Não foi possível validar sua conta. Entre novamente.',
                color: 'red',
                options: true
            })
            return changePanel('login')
        }

        if (!options) {
            this.launching = false
            infoStartingBOX.style.display = "none"
            playInstanceBTN.style.display = "flex"
            new popup().openPopup({
                title: 'Erro',
                content: 'A instância selecionada não foi encontrada.',
                color: 'red',
                options: true
            })
            return
        }

        if (authenticator?.meta?.type === 'Xbox') {
            let refreshed = await refreshMicrosoftAccount(this.config.client_id, authenticator)
            if (refreshed?.error) {
                this.launching = false
                infoStartingBOX.style.display = "none"
                playInstanceBTN.style.display = "flex"
                new popup().openPopup({
                    title: 'Sessão inválida',
                    content: 'Não foi possível renovar a sessão da conta. Entre novamente com a Microsoft.',
                    color: 'red',
                    options: true
                })
                return
            }
            refreshed.ID = authenticator.ID
            await this.db.updateData('accounts', refreshed, authenticator.ID)
            authenticator = refreshed
        }

        let dataRoot = `${await appdata()}/${process.platform == 'darwin' ? this.config.dataDirectory : `.${this.config.dataDirectory}`}`
        try {
            applyGpuLaunchEnvironment()
            ensureDedicatedGpuPreference(configClient.java_config.java_path, path.join(dataRoot, 'runtime'))
        } catch (err) {
            console.warn('Preferência de GPU dedicada não aplicada:', err)
        }

        let jvmArgs = Array.isArray(options.jvm_args) ? [...options.jvm_args] : []
        for (let arg of ['-Djava.net.preferIPv4Stack=true', '-Djava.net.preferIPv6Addresses=false']) {
            if (!jvmArgs.includes(arg)) jvmArgs.push(arg)
        }

        let launch = new Launch()
        let opt = {
            url: options.url,
            authenticator: authenticator,
            timeout: 10000,
            path: dataRoot,
            instance: options.name,
            version: options.loader.minecraft_version,
            detached: configClient.launcher_config.closeLauncher == "close-all" ? false : true,
            downloadFileMultiple: configClient.launcher_config.download_multi,
            intelEnabledMac: configClient.launcher_config.intelEnabledMac,

            loader: {
                type: options.loader.loader_type,
                build: options.loader.loader_version,
                enable: options.loader.loader_type == 'none' ? false : true
            },

            verify: options.verify,

            ignored: [...options.ignored],

            java: {
                path: configClient.java_config.java_path,
            },

            JVM_ARGS: jvmArgs,
            GAME_ARGS: options.game_args ? options.game_args : [],

            screen: {
                width: configClient.game_config.screen_size.width,
                height: configClient.game_config.screen_size.height
            },

            memory: {
                min: `${configClient.java_config.java_memory.min * 1024}M`,
                max: `${configClient.java_config.java_memory.max * 1024}M`
            }
        }

        launch.Launch(opt);

        playInstanceBTN.style.display = "none"
        infoStartingBOX.style.display = "block"
        progressBar.style.display = "";
        infoStarting.innerHTML = `Verificando`
        ipcRenderer.send('main-window-progress-load')

        launch.on('extract', extract => {
            ipcRenderer.send('main-window-progress-load')
            console.log(extract);
        });

        launch.on('progress', (progress, size) => {
            infoStarting.innerHTML = `Baixando ${((progress / size) * 100).toFixed(0)}%`
            ipcRenderer.send('main-window-progress', { progress, size })
            progressBar.value = progress;
            progressBar.max = size;
        });

        launch.on('check', (progress, size) => {
            infoStarting.innerHTML = `Verificando ${((progress / size) * 100).toFixed(0)}%`
            ipcRenderer.send('main-window-progress', { progress, size })
            progressBar.value = progress;
            progressBar.max = size;
        });

        launch.on('estimated', (time) => {
            let hours = Math.floor(time / 3600);
            let minutes = Math.floor((time - hours * 3600) / 60);
            let seconds = Math.floor(time - hours * 3600 - minutes * 60);
            console.log(`${hours}h ${minutes}m ${seconds}s`);
        })

        launch.on('speed', (speed) => {
            console.log(`${(speed / 1067008).toFixed(2)} Mb/s`)
        })

        launch.on('patch', patch => {
            console.log(patch);
            ipcRenderer.send('main-window-progress-load')
            infoStarting.innerHTML = `Aplicando patch...`
        });

        launch.on('data', (e) => {
            progressBar.style.display = "none"
            if (configClient.launcher_config.closeLauncher == 'close-launcher') {
                ipcRenderer.send("main-window-hide")
            };
            new logger('Minecraft', '#36b030');
            ipcRenderer.send('main-window-progress-load')
            infoStarting.innerHTML = `Iniciando o jogo...`
            console.log(e);
        })

        launch.on('close', code => {
            this.launching = false
            if (configClient.launcher_config.closeLauncher == 'close-launcher') {
                ipcRenderer.send("main-window-show")
            };
            ipcRenderer.send('main-window-progress-reset')
            infoStartingBOX.style.display = "none"
            playInstanceBTN.style.display = "flex"
            infoStarting.innerHTML = `Verificando`
            new logger(pkg.name, '#7289da');
            console.log('Close');
        });

        launch.on('error', err => {
            let popupError = new popup()

            popupError.openPopup({
                title: 'Erro',
                content: err.error,
                color: 'red',
                options: true
            })

            this.launching = false
            if (configClient.launcher_config.closeLauncher == 'close-launcher') {
                ipcRenderer.send("main-window-show")
            };
            ipcRenderer.send('main-window-progress-reset')
            infoStartingBOX.style.display = "none"
            playInstanceBTN.style.display = "flex"
            infoStarting.innerHTML = `Verificando`
            new logger(pkg.name, '#7289da');
            console.log(err);
        });
    }

    getdate(e) {
        let date = new Date(e)
        let year = date.getFullYear()
        let month = date.getMonth() + 1
        let day = date.getDate()
        let allMonth = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
        return { year: year, month: allMonth[month - 1], day: day }
    }
}
export default Home;