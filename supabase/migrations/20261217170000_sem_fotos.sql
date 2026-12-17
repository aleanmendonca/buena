-- Tira as fotos de banco de imagens (Pexels). Ficam só as fotos enviadas pelo admin.
update produtos set foto = null where foto like 'https://images.pexels.com/%';
