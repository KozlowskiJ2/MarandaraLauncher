/**
 * @author Luuxis
 * Luuxis License v1.0 (voir fichier LICENSE pour les détails en FR/EN)
 *
 * Índice estático no estilo Velvet: o launcher lê JSON público
 * (config.json, articles.json, instances.json) e a lista de arquivos
 * com SHA-1. Em desenvolvimento, NODE_ENV=dev aponta para o backend local.
 */

const pkg = require('../package.json');
const nodeFetch = require("node-fetch");
const convert = require('xml-js');

const dev = process.env.NODE_ENV === 'dev';
const localUrl = process.env.MARANDARA_BACKEND_URL || 'http://127.0.0.1:3847';
let url = dev
    ? localUrl
    : (pkg.user ? `${pkg.url}/${pkg.user}` : pkg.url);
url = String(url || '').replace(/\/+$/, '');

async function fetchJson(candidates) {
    let lastError = { error: { code: 'unreachable', message: 'servidor inacessível' } };
    for (const candidate of candidates) {
        try {
            const response = await nodeFetch(candidate);
            if (response.status === 200) return response.json();
            lastError = { error: { code: response.statusText, message: 'servidor inacessível' } };
        } catch (error) {
            lastError = { error };
        }
    }
    throw lastError;
}

class Config {
    GetConfig() {
        return fetchJson([`${url}/config.json`, `${url}/config`]);
    }

    async getInstanceList() {
        let instances = await fetchJson([`${url}/instances.json`, `${url}/instances`]);
        let instancesList = [];
        instances = Object.entries(instances);

        for (let [name, data] of instances) {
            let instance = data;
            instancesList.push(instance);
        }
        return instancesList;
    }

    async getNews(config) {
        if (config.rss) {
            return new Promise((resolve, reject) => {
                nodeFetch(config.rss).then(async config => {
                    if (config.status === 200) {
                        let news = [];
                        let response = await config.text();
                        response = (JSON.parse(convert.xml2json(response, { compact: true })))?.rss?.channel?.item;

                        if (!Array.isArray(response)) response = [response];
                        for (let item of response) {
                            news.push({
                                title: item.title._text,
                                content: item['content:encoded']._text,
                                author: item['dc:creator']._text,
                                publish_date: item.pubDate._text
                            });
                        }
                        return resolve(news);
                    }
                    else return reject({ error: { code: config.statusText, message: 'servidor inacessível' } });
                }).catch(error => reject({ error }));
            });
        }

        return fetchJson([`${url}/articles.json`, `${url}/articles`]);
    }
}

export default new Config;
