#!/usr/bin/python3
"""Package the clipped official GHSL (2018) and Copernicus GLO-30 rasters.
Run with GDAL/numpy installed: prepare-geodata.py HEIGHT.tif DEM.tif OUTPUT.json.
Both input rasters must cover Bahawalpur in EPSG:4326."""
import json, sys
from osgeo import gdal
import numpy as np
def pack(path,dem=False):
    d=gdal.Open(path)
    if dem:
        d=gdal.Translate('',d,format='MEM',width=160,height=160,resampleAlg='average')
    a=d.ReadAsArray().astype('float64')
    if dem:
        padded=np.pad(a,1,mode='edge')
        a=sum(padded[i:i+a.shape[0],j:j+a.shape[1]] for i in range(3) for j in range(3))/9
    a=np.where(np.isfinite(a)&(a>=0)&(a<10000),a,0)
    return dict(w=d.RasterXSize,h=d.RasterYSize,gt=list(d.GetGeoTransform()),values=np.rint(a*10).astype(int).flatten().tolist(),units='decimetres',source='Copernicus DEM GLO-30 (smoothed DSM)' if dem else 'GHSL GHS-BUILT-H ANBH 2018 (average net building height)',nativeResolutionArcSeconds=1 if dem else 3)
with open(sys.argv[3],'w') as f:
    json.dump(dict(height=pack(sys.argv[1]),terrain=pack(sys.argv[2],True)),f,separators=(',',':'))
