import matplotlib.pyplot as plt

years = [2020, 2021, 2022, 2023, 2024, 2025]
series = {
    "Solar": [9, 12, 16, 21, 27, 33],
    "Wind": [21, 22, 24, 25, 27, 29],
    "Hydro": [16, 16, 15, 16, 15, 15],
    "Biomass": [8, 8, 9, 9, 9, 10],
    "Geothermal": [1, 1, 1, 2, 2, 2],
}

fig, ax = plt.subplots(figsize=(8, 4.5))
for name, values in series.items():
    ax.plot(years, values, label=name)
ax.set_ylabel("Share of electricity (%)")
ax.legend()
fig.savefig("energy.png", dpi=150)
