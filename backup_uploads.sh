#!/bin/bash

# ============================================
# Script 1: Backup uploads folder (run on SERVER)
# ============================================

BACKEND_DIR="/home/rendy/screenboard/screenboard-v2-backend"
UPLOADS_DIR="$BACKEND_DIR/uploads"
BACKUP_DIR="$BACKEND_DIR"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
ZIP_NAME="uploads_backup_$TIMESTAMP.zip"
ZIP_PATH="$BACKUP_DIR/$ZIP_NAME"

echo "📦 Starting backup..."
echo "   Source : $UPLOADS_DIR"
echo "   Output : $ZIP_PATH"

cd "$BACKEND_DIR" || { echo "❌ Backend dir not found!"; exit 1; }

zip -r "$ZIP_NAME" uploads/

if [ $? -eq 0 ]; then
  echo ""
  echo "✅ Backup successful!"
  echo "   File   : $ZIP_PATH"
  echo "   Size   : $(du -sh "$ZIP_NAME" | cut -f1)"
else
  echo "❌ Backup failed!"
  exit 1
fi