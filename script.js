// O nome do arquivo que vimos na pasta (a imagem fornecida)
const imgUrl = 'city.jpeg';

// Elementos da UI
const listContainer = document.getElementById('locations-list');
const exportBtn = document.getElementById('export-btn');
const importBtn = document.getElementById('import-btn');
const importFileInput = document.getElementById('import-file');

// Cria uma instância de Imagem para obter as dimensões reais antes de criar o mapa
const img = new Image();
img.src = imgUrl;

let map;
let markersData = [];

img.onload = function() {
    const w = img.width;
    const h = img.height;

    // Inicializa o mapa do Leaflet usando CRS.Simple (um sistema de coordenadas plano para imagens)
    map = L.map('map', {
        crs: L.CRS.Simple,
        minZoom: -2,
        maxZoom: 3
    });

    // Os limites (bounds) da imagem. Leaflet mapeia eixos como Lat (Y) e Lng (X), de baixo para cima.
    const bounds = [[0, 0], [h, w]];
    
    // Adiciona a imagem como uma camada
    L.imageOverlay(imgUrl, bounds).addTo(map);

    // Ajusta o zoom inicial para caber toda a imagem
    map.fitBounds(bounds);
    map.setMaxBounds(bounds); // Impede que arraste p fora do mapa
    
    // Carrega dados salvos localmente
    loadLocations();

    // Evento de clique para adicionar marcadores
    map.on('click', function(e) {
        // Pega as coordenadas X e Y
        const x = Math.round(e.latlng.lng);
        const y = Math.round(e.latlng.lat);

        // Bloqueia cliques fora dos limites da imagem
        if (x < 0 || x > w || y < 0 || y > h) return;

        // Pede o nome
        const locName = prompt("Digite o nome ou descrição desta localização:");
        
        if (locName && locName.trim() !== "") {
            addMarker(locName, x, y);
            saveLocations();
        }
    });
};

img.onerror = function() {
    alert("ERRO: A imagem 'city.jpeg' não foi carregada.\n\nVerifique se o nome do arquivo na pasta é exatamente 'city.jpeg'.");
};


// --- Funções Auxiliares --- //

// Adiciona um ponto/marcador
function addMarker(name, x, y, id = null) {
    if (!id) id = Date.now().toString();

    // Cria o marcador Leaflet 
    const marker = L.marker([y, x]).addTo(map);
    
    // HTML pro poupupzinho qnd clica no marcador
    const popupContent = `
        <div style="text-align:center;">
            <b>${name}</b><br/>
            <small>X: ${x} | Y: ${y}</small>
        </div>
    `;
    marker.bindPopup(popupContent);
    marker.openPopup();

    // Salva na memória
    const markerData = { id, name, x, y, markerInstance: marker };
    markersData.push(markerData);
    
    // Atualiza o painel
    updateSidebarList();
}


// Remove marcador especifico
function removeMarker(id) {
    const index = markersData.findIndex(item => item.id === id);
    if(index !== -1) {
        map.removeLayer(markersData[index].markerInstance);
        markersData.splice(index, 1);
        updateSidebarList();
        saveLocations();
    }
}


// UI Handler Principal (Sidebar)
function updateSidebarList() {
    listContainer.innerHTML = '';
    
    // Mostrar botão de baixar dados se tiver coisa
    if (markersData.length > 0) {
        exportBtn.style.display = 'block';
    } else {
        exportBtn.style.display = 'none';
    }

    // Desenha cada item no HTML
    markersData.forEach((item) => {
        const li = document.createElement('li');
        
        li.innerHTML = `
            <div class="loc-info">
                <span class="loc-name">${item.name}</span>
                <span class="loc-coords">Cod: X:${item.x} | Y:${item.y}</span>
            </div>
            <button class="loc-delete" title="Excluir o Local">X</button>
        `;
        
        // Faz a listinha ser clicavel e voar pro lugar
        li.querySelector('.loc-info').onclick = () => {
            map.flyTo([item.y, item.x], 1, { animate: true, duration: 0.5 });
            item.markerInstance.openPopup();
        };

        // Deletar Local
        li.querySelector('.loc-delete').onclick = (e) => {
            e.stopPropagation(); // para nao ativar o click loc-info tambem
            if(confirm(`Tem certeza que deseja remover o local "${item.name}"?`)) {
                removeMarker(item.id);
            }
        };

        listContainer.appendChild(li);
    });
}


// --- Persistência de Dados (Local Storage) --- //
function saveLocations() {
    const dataToSave = markersData.map(item => ({
        id: item.id,
        name: item.name,
        x: item.x,
        y: item.y
    }));
    localStorage.setItem('map_locations', JSON.stringify(dataToSave));
}

function loadLocations() {
    const saved = localStorage.getItem('map_locations');
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            parsed.forEach(item => {
                // Previne re-adicionar caso de algum bug esquisito
                if(!markersData.find(m => m.id === item.id)) {
                    addMarker(item.name, item.x, item.y, item.id);
                }
            });
        } catch(e) {
            console.error("Erro no localstorage", e);
        }
    }
}


// Exportar os Pontinhos!
exportBtn.onclick = () => {
    const dataToExport = markersData.map(item => ({
        id: item.id,
        name: item.name,
        coordenadas: {
            x: item.x,
            y: item.y
        }
    }));
    
    // Blob nativo para download txt/json
    const blob = new Blob([JSON.stringify(dataToExport, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `meus_locais_mapa.json`;
    a.click();
    
    URL.revokeObjectURL(url);
};

// --- Importação de Dados JSON --- //
importBtn.onclick = () => {
    importFileInput.click();
};

importFileInput.onchange = (e) => {
    const file = e.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const data = JSON.parse(event.target.result);
                let addedCount = 0;
                
                // Limpa os marcadores atuais antes de importar (opcional, aqui estamos apenas adicionando)
                
                data.forEach(item => {
                    // Verifica se o item tem a estrutura correta (mesmo formato da exportação)
                    if (item.name && item.coordenadas && item.coordenadas.x !== undefined && item.coordenadas.y !== undefined) {
                         // Evita duplicatas verificando IDs ou nomes no momento da adição, mas aqui a addMarker cria novo ID se omitido.
                         // Pra importar vamos gerar um id novo para cada ponto do arquivo
                         addMarker(item.name, item.coordenadas.x, item.coordenadas.y);
                         addedCount++;
                    }
                });
                
                saveLocations(); // Salva a atualização no storage
                
                if(addedCount > 0){
                    alert(`Sucesso! ${addedCount} locais foram importados.`);
                } else {
                    alert('Nenhum local válido encontrado no modo esperado de arquivo JSON.');
                }
                
            } catch (err) {
                console.error("Erro ao ler JSON:", err);
                alert("Erro ao ler o arquivo: Certifique-se que o formato seja válido.");
            }
            // Reseta o input pro caso da pessoa tentar carregar o mesmo arquivo de novo depois
            importFileInput.value = ''; 
        };
        reader.readAsText(file);
    }
};