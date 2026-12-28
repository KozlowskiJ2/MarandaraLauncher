<?php
$metaFile = __DIR__ . '/instance-meta.json';
if (file_exists($metaFile)) {
    $meta = json_decode(file_get_contents($metaFile), true);
    if (is_array($meta)) {
        foreach ($meta as $name => $data) {
            if (!isset($instance[$name]) || !is_array($data)) {
                continue;
            }
            $instance[$name] = array_merge($instance[$name], $data);
        }
    }
}
?>
