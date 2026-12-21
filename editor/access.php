<?php
header('Cache-Control: no-store');
http_response_code(410);
exit('Hosted editing is disabled. Edit using the local Node server, then upload alderney-world.json to publish.');
