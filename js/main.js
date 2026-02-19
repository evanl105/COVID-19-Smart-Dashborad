// assign the access token
mapboxgl.accessToken =
    'pk.eyJ1IjoiZXZhbmwwNSIsImEiOiJjbWt4M2Y0ZnowNXZwM2xweThxYnFjcDB5In0.XxjjIm-nb_VvwOundHXISw';

// declare the map object
let map = new mapboxgl.Map({
    container: 'map', // container ID
    style: 'mapbox://styles/mapbox/dark-v10',
    zoom: 4, // starting zoom
    minZoom: 4,
    center: [-98, 39] // starting center
});

// declare the coordinated chart as well as other variables.
let covidChart = null,
    totalCases = 0;

// create a few constant variables.
const grades = [100, 1000, 10000, 25000, 50000],
    colors = ['#fff5eb', '#fee6ce', '#fdd0a2', '#fdae6b', '#e6550d'];
    radii = [4, 7, 10, 15, 22];

// create the legend object and anchor it to the html element with id legend.
const legend = document.getElementById('legend');

//set up legend grades content and labels
let labels = ['<strong>COVID-19 Cases</strong>'], vbreak;

//iterate through grades and create a scaled circle and label for each
for (var i = 0; i < grades.length; i++) {
    vbreak = grades[i];
    // you need to manually adjust the radius of each dot on the legend 
    // in order to make sure the legend can be properly referred to the dot on the map.
    dot_radii = 2 * radii[i];
    labels.push(
        '<p class="break"><i class="dot" style="background:' + colors[i] +
        '; width:' + dot_radii + 'px; height:' + dot_radii +
        'px;"></i> <span class="dot-label">' + vbreak + '+</span></p>'
    );
}
const source =
    '<p style="text-align: right; font-size:10pt">Source: <a href="https://github.com/nytimes/covid-19-data/blob/43d32dde2f87bd4dafbb7d23f5d9e878124018b8/live/us-counties.csv">New York Times</a></p>';

// join all the labels and the source to create the legend content.
legend.innerHTML = labels.join('') + source;



// define the asynchronous function to load geojson data.
async function geojsonFetch() {

    // Await operator is used to wait for a promise. 
    // An await can cause an async function to pause until a Promise is settled.
    let response;
    response = await fetch('assets/us-covid-2020-counts.json');
    covid = await response.json();



    //load data to the map as new layers.
    //map.on('load', function loadingData() {
    map.on('load', () => { //simplifying the function statement: arrow with brackets to define a function

        // when loading a geojson, there are two steps
        // add a source of the data and then add the layer out of the source
        map.addSource('covid', {
            type: 'geojson',
            data: covid
        });


        map.addLayer({
                'id': 'covid-layer',
                'type': 'circle',
                'source': 'covid',
                'paint': {
                    // increase the radii of the circle as mag value increases
                    'circle-radius': {
                        'property': 'cases',
                        'stops': [
                            [grades[0], radii[0]],
                            [grades[1], radii[1]],
                            [grades[2], radii[2]]
                        ]
                    },
                    // change the color of the circle as mag value increases
                    'circle-color': {
                        'property': 'cases',
                        'stops': [
                            [grades[0], colors[0]],
                            [grades[1], colors[1]],
                            [grades[2], colors[2]]
                        ]
                    },
                    'circle-stroke-color': 'white',
                    'circle-stroke-width': 1,
                    'circle-opacity': 0.6
                }
            },
            'waterway-label' // make the thematic layer above the waterway-label layer.
        );


        // click on each dot to view magnitude in a popup
        map.on('click', 'covid-layer', (event) => {
            new mapboxgl.Popup()
                .setLngLat(event.features[0].geometry.coordinates)
                .setHTML(`<strong>Total Cases:</strong> ${event.features[0].properties.cases}`)
                .addTo(map);
        });



        // the coordinated chart relevant operations

        // found the the magnitudes of all the earthquakes in the displayed map view.        
        magnitudes = calCovid(covid, map.getBounds());
        
        // enumerate the number of covid cases.
        numCovid = magnitudes[100] + magnitudes[1000] + magnitudes[10000] + magnitudes[25000] + magnitudes[50000];

        // update the content of the element covid-count.
        document.getElementById("covid-count").innerHTML = numCovid;

        // add "mag" to the beginning of the x variable - the magnitude, and "#" to the beginning of the y variable - the number of covid cases of similar magnitude.
        x = Object.keys(magnitudes);
        x.unshift("cases")
        y = Object.values(magnitudes);
        y.unshift("#")


        // generate the chart
        covidChart = c3.generate({
            size: {
                height: 350,
                width: 460
            },
            data: {
                x: 'cases',
                columns: [x, y],
                type: 'bar', // make a bar chart.
                colors: {
                    '#': (d) => {
                        return colors[d["x"]];
                    }
                },
                onclick: function (d) { // update the map and sidebar once the bar is clicked.
                    let floor = parseInt(x[1 + d["x"]]),
                        ceiling = floor * 10;

                    map.setFilter('covid-layer',
                        ['all',
                            ['>=', 'cases', floor],
                            ['<', 'cases', ceiling]
                        ]);
                }
            },
            axis: {
                x: { //magnitude
                    type: 'category',
                },
                y: { //count
                    min: 0,
                }
            },
            legend: {
                show: false
            },
            bindto: "#covid-chart" //bind the chart to the place holder element "covid-chart".
        });

    });



    //load data to the map as new layers.
    //map.on('load', function loadingData() {
    map.on('idle', () => { //simplifying the function statement: arrow with brackets to define a function

        magnitudes = calCovid(covid, map.getBounds());
        numCovid = magnitudes[1000] + magnitudes[10000] + magnitudes[50000];
        document.getElementById("covid-count").innerHTML = numCovid;


        x = Object.keys(magnitudes);
        x.unshift("cases")
        y = Object.values(magnitudes);
        y.unshift("#")

        // after finishing each map reaction, the chart will be rendered in case the current bbox changes.
        covidChart.load({
            columns: [x, y]
        });
    });
}

// call the geojson loading function
geojsonFetch();

function calCovid(currentCovid, currentMapBounds) {

    let magnitudesClasses = {
        100: 0,
        1000: 0,
        10000: 0,
        25000: 0,
        50000: 0
    };
    currentCovid.features.forEach(function (d) { // d indicate a feature of currentEarthquakes
        // contains is a spatial operation to determine whether a point within a bbox or not.
        if (currentMapBounds.contains(d.geometry.coordinates)) {
            let c = d.properties.cases;

            if (c >= 50000) magnitudesClasses[50000]++;
            else if (c >= 25000) magnitudesClasses[25000]++;
            else if (c >= 10000) magnitudesClasses[10000]++;
            else if (c >= 1000) magnitudesClasses[1000]++;
            else if (c >= 100) magnitudesClasses[100]++;
        }

    })
    return magnitudesClasses;
}

// capture the element reset and add a click event to it.
const reset = document.getElementById('reset');
reset.addEventListener('click', event => {

    // this event will trigger the map fly to its origin location and zoom level.
    map.flyTo({
        zoom: 4,
        center: [-98, 39]
    });
    // also remove all the applied filters
    map.setFilter('covid-layer', null)


});