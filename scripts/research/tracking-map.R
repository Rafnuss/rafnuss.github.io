# Tracking project card: world map of the most likely path of every track in the open Master
# GeoLocator Data Package (GeoPressure/GeoLocatorMaster, data/master). Re-run when the Master grows:
#   Rscript scripts/research/tracking-map.R ~/Documents/GitHub/GeoLocatorMaster/data/master /tmp/world.png
#   ffmpeg -i /tmp/world.png -vf scale=1000:500 -map_metadata -1 -q:v 3 public/research/projects/tracking.jpg
# Needs sf, ggplot2, dplyr, readr and rnaturalearth.

suppressPackageStartupMessages({
  library(sf); library(ggplot2); library(dplyr); library(readr); library(rnaturalearth)
})
args <- commandArgs(TRUE)
master <- args[1]; out <- args[2]

paths <- read_csv(file.path(master, "paths.csv"), show_col_types = FALSE) |>
  filter(type == "most_likely", !is.na(lat), !is.na(lon)) |>
  arrange(tag_id, stap_id)
tags <- read_csv(file.path(master, "tags.csv"), show_col_types = FALSE) |>
  select(tag_id, datapackage_id)
paths <- left_join(paths, tags, by = "tag_id")

crs <- "+proj=robin +lon_0=0"
lines <- paths |>
  group_by(tag_id, datapackage_id) |>
  filter(n() > 1) |>
  summarise(geometry = st_sfc(st_linestring(cbind(lon, lat)), crs = 4326), .groups = "drop") |>
  st_as_sf() |>

  st_transform(crs)

pal <- c("#f4a259", "#f6c177", "#e8775a", "#c6a0e8", "#9db4e8", "#e05a7a", "#fde2a7", "#f28c6b", "#b9a3f0")
dps <- unique(lines$datapackage_id)
set.seed(3)
lines$col <- sample(rep(pal, length.out = nrow(lines)))

world <- ne_countries(scale = 50, returnclass = "sf") |> st_transform(crs)
grat <- st_graticule(lat = c(-89.9, 89.9), lon = c(-169.9, 189.9), ndiscr = 400) |> st_transform(crs)
globe <- st_polygon(list(cbind(c(rep(-180, 181), rep(180, 181), -180),
                               c(seq(-90, 90), seq(90, -90), -90)))) |>
  st_sfc(crs = 4326) |> st_transform(crs)

bb <- st_bbox(globe)
w <- bb["xmax"] - bb["xmin"]; ymid <- (bb["ymin"] + bb["ymax"]) / 2
# 2:1 frame on the whole globe width, slightly shifted north (little to show in Antarctica)
ylim <- c(ymid - w / 4, ymid + w / 4) + 0.05 * w

p <- ggplot() +
  geom_sf(data = world, fill = "#2b4d66", colour = "#3d627c", linewidth = 0.15) +
  geom_sf(data = lines, aes(colour = col), linewidth = 2, alpha = 0.10) +
  geom_sf(data = lines, aes(colour = col), linewidth = 0.5, alpha = 0.8) +
  scale_colour_identity() +
  coord_sf(crs = crs, xlim = c(bb["xmin"], bb["xmax"]), ylim = ylim, expand = FALSE) +
  theme_void() +
  theme(plot.background = element_rect(fill = "#22405a", colour = NA),
        panel.background = element_rect(fill = "#22405a", colour = NA),
        plot.margin = margin(0, 0, 0, 0))

ggsave(out, p, width = 10, height = 5, dpi = 200, bg = "#22405a")
cat(nrow(lines), "tracks from", length(dps), "data packages\n")
